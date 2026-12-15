// Emails the store when an order is placed.
//
// Called by the database webhook on INSERT into public.orders (migration
// 0014_new_order_alert.sql). Setup steps: README.md beside this file.
//
// Secrets (Supabase → Edge Functions → Secrets), never in code:
//   RESEND_API_KEY        Resend → API Keys
//   ALERT_EMAIL           who gets the email
//   ORDER_WEBHOOK_SECRET  the same value as Vault's new_order_alert_secret
//   ALERT_FROM            optional; the sender once the domain is verified in Resend

import { createClient } from "npm:@supabase/supabase-js@2.107.0";
import { type AlertOrder, buildOrderEmail } from "./email.ts";

// Resend's shared test sender. It delivers ONLY to the Resend account's own address, so
// until levelxeg.com is verified there, ALERT_EMAIL has to be that address.
const TEST_SENDER = "LevelX <onboarding@resend.dev>";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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

async function loadOrder(id: string): Promise<AlertOrder> {
  const supabase = createClient(setting("SUPABASE_URL"), adminKey(), {
    auth: { persistSession: false },
  });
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

async function sendEmail(order: AlertOrder): Promise<void> {
  const request: RequestInit = {
    method: "POST",
    headers: {
      Authorization: `Bearer ${setting("RESEND_API_KEY")}`,
      "Content-Type": "application/json",
      // One email per order, however many times this runs.
      "Idempotency-Key": `new-order/${order.id}`,
    },
    body: JSON.stringify({
      from: Deno.env.get("ALERT_FROM")?.trim() || TEST_SENDER,
      to: [setting("ALERT_EMAIL")],
      ...buildOrderEmail(order),
    }),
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
    if (req.headers.get("x-webhook-secret") !== setting("ORDER_WEBHOOK_SECRET")) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const id = (await req.json().catch(() => null))?.record?.id;
    if (typeof id !== "string" || !UUID.test(id)) {
      return Response.json({ error: "Expected an orders INSERT payload" }, { status: 400 });
    }

    const order = await loadOrder(id);
    await sendEmail(order);
    console.log(`alert sent for ${order.order_number}`);
    return Response.json({ ok: true });
  } catch (err) {
    console.error("new-order-alert failed:", err instanceof Error ? err.message : err);
    return Response.json({ error: "Alert not sent" }, { status: 500 });
  }
});
