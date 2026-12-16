// Emails the store and the customer when an order is placed.
//
// Called by the database webhook on INSERT into public.orders (migration
// 0014_new_order_alert.sql). Setup steps: README.md beside this file.
//
// Secrets (Supabase → Edge Functions → Secrets), never in code:
//   RESEND_API_KEY  Resend → API Keys. The only one that has to be set.
//   ALERT_EMAIL     optional; who at the store gets the alert
//   ALERT_FROM      optional; the sender

import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2.107.0";
import { type AlertOrder, buildCustomerEmail, buildStoreEmail, type Email } from "./email.ts";

// Resend only sends from a domain verified in it, so nothing leaves until levelxeg.com is.
const STORE_EMAIL = "orders@levelxeg.com";
const SENDER = `LevelX <${STORE_EMAIL}>`;
const SUPPORT_EMAIL = "support@levelxeg.com"; // also lib/contact.ts

// Nobody proves they own the address they type at checkout, so one address gets at most
// this many confirmations an hour: the shop must not become a way to flood an inbox.
const MAX_CONFIRMATIONS_PER_HOUR = 3;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** One plain address. create_cod_order() stores whatever it is given. */
const EMAIL = /^[^\s@<>,;:"()]+@[^\s@<>,;:"()]+\.[^\s@<>,;:"()]+$/;

function setting(name: string): string {
  const value = Deno.env.get(name)?.trim();
  if (!value) throw new Error(`secret ${name} is not set`);
  return value;
}

/** New projects hand functions a JSON map of secret keys, older ones a single key. */
function adminKey(): string {
  const keys = Deno.env.get("SUPABASE_SECRET_KEYS");
  return (keys && JSON.parse(keys).default) || setting("SUPABASE_SERVICE_ROLE_KEY");
}

/** The secret is made and kept in Vault (0014), so there is no copy of it to set up here. */
async function isOurWebhook(supabase: SupabaseClient, secret: string | null): Promise<boolean> {
  if (!secret) return false;
  const { data, error } = await supabase.rpc("is_new_order_alert_secret", { p_secret: secret });
  if (error) throw new Error(`could not check the webhook secret: ${error.message}`);
  return data === true;
}

async function loadOrder(supabase: SupabaseClient, id: string): Promise<AlertOrder> {
  // Read back rather than taken from the webhook: create_cod_order() inserts the order
  // with zero totals and fills them in after its items, so the inserted row has neither.
  // The webhook leaves only once that transaction has committed.
  const { data, error } = await supabase
    .from("orders")
    .select(
      "id, order_number, customer_name, phone, email, address, city, governorate, notes, " +
        "subtotal, shipping, total, created_at, order_items(product_name, sku_code, price, qty)",
    )
    .eq("id", id)
    .single();
  if (error) throw new Error(`could not read order ${id}: ${error.message}`);
  return data as unknown as AlertOrder;
}

/** The address to confirm to, or null when there is none or it has had enough already. */
async function confirmationAddress(supabase: SupabaseClient, order: AlertOrder): Promise<string | null> {
  const email = order.email?.trim();
  if (!email || !EMAIL.test(email)) return null;

  const { count, error } = await supabase
    .from("orders")
    .select("id", { count: "exact", head: true })
    .eq("email", order.email)
    .gte("created_at", new Date(Date.now() - 3_600_000).toISOString());
  if (error) throw new Error(`could not count recent orders: ${error.message}`);
  if ((count ?? 0) > MAX_CONFIRMATIONS_PER_HOUR) {
    console.warn(`no confirmation for ${order.order_number}: too many orders from this address`);
    return null;
  }
  return email;
}

/** `key`: one email per order and reader, however many times this runs. */
async function sendEmail(key: string, to: string, email: Email): Promise<void> {
  const request: RequestInit = {
    method: "POST",
    headers: {
      Authorization: `Bearer ${setting("RESEND_API_KEY")}`,
      "Content-Type": "application/json",
      "Idempotency-Key": key,
    },
    body: JSON.stringify({ from: Deno.env.get("ALERT_FROM")?.trim() || SENDER, to: [to], ...email }),
  };

  // The webhook is sent once and never retried, so a brief Resend outage is retried here.
  let failure = "";
  for (const wait of [0, 1000, 3000]) {
    if (wait) await new Promise((resolve) => setTimeout(resolve, wait));
    try {
      const res = await fetch("https://api.resend.com/emails", request);
      if (res.ok) return;
      failure = `Resend answered ${res.status}: ${await res.text()}`;
      if (res.status !== 429 && res.status < 500) break; // wrong key or recipient: retrying won't help
    } catch (err) {
      failure = `Resend could not be reached: ${err}`;
    }
  }
  throw new Error(failure);
}

Deno.serve(async (req) => {
  try {
    const supabase = createClient(setting("SUPABASE_URL"), adminKey(), {
      auth: { persistSession: false },
    });
    if (!(await isOurWebhook(supabase, req.headers.get("x-webhook-secret")))) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const id = (await req.json().catch(() => null))?.record?.id;
    if (typeof id !== "string" || !UUID.test(id)) {
      return Response.json({ error: "Expected an orders INSERT payload" }, { status: 400 });
    }
    const order = await loadOrder(supabase, id);

    // The store first: if the day's email allowance runs out, the order still has to be
    // seen. Either one failing must not stop the other.
    const failures: string[] = [];
    const attempt = async (who: string, send: () => Promise<void>) => {
      try {
        await send();
      } catch (err) {
        failures.push(`${who}: ${err instanceof Error ? err.message : err}`);
      }
    };

    await attempt("store alert", () =>
      sendEmail(
        `new-order/${order.id}`,
        Deno.env.get("ALERT_EMAIL")?.trim() || STORE_EMAIL,
        buildStoreEmail(order),
      ));
    await attempt("customer confirmation", async () => {
      const to = await confirmationAddress(supabase, order);
      if (to) await sendEmail(`order-received/${order.id}`, to, buildCustomerEmail(order, SUPPORT_EMAIL));
    });

    if (failures.length) throw new Error(`${order.order_number}: ${failures.join(" | ")}`);
    console.log(`emails sent for ${order.order_number}`);
    return Response.json({ ok: true });
  } catch (err) {
    console.error("new-order-alert failed:", err instanceof Error ? err.message : err);
    return Response.json({ error: "Not everything was sent" }, { status: 500 });
  }
});
