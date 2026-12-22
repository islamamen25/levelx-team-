// POST /api/orders — place a Cash-on-Delivery order (guest checkout, no auth)
//
// The browser sends contact details plus variant_id + qty only. It never sends
// prices: place_cod_order() → create_cod_order() looks those up from the DB and computes VAT and
// total itself, so a tampered payload cannot buy a 1300 EGP cable for 1 EGP.
// See supabase/migrations/0003_orders_cod.sql §5.
//
// place_cod_order() only answers to ORDER_SERVER_SECRET, so orders can't be placed around
// this route, and it holds the limits that count (per phone, per client, units per order):
// the in-memory one below is separate in every server instance. See migration 0015.

import { createHmac } from "node:crypto";
import { revalidateTag } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { normalizeEgyptMobile } from "@/lib/phone";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { rateLimit, rateLimitHeaders, getClientId } from "@/lib/rate-limit";

const UuidLike = z
  .string()
  .regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "Invalid UUID");

const OrderSchema = z.object({
  customer_name: z.string().trim().min(2).max(120),
  phone: z.string().max(40).transform((value, ctx) => {
    const mobile = normalizeEgyptMobile(value);
    if (mobile) return mobile;
    ctx.addIssue({ code: "custom", message: "Not an Egyptian mobile number" });
    return z.NEVER;
  }),
  address:       z.string().trim().min(5).max(400),
  city:          z.string().trim().min(2).max(80),
  // One of the 27 Egyptian governorates — drives the delivery fee, which
  // create_cod_order() recomputes from store_configuration.delivery.
  governorate:   z.string().trim().min(2).max(60),
  email:         z.union([z.string().trim().email().max(200), z.literal("")]).optional(),
  postal_code:   z.string().trim().max(20).optional(),
  notes:         z.string().trim().max(1000).optional(),
  items: z
    .array(z.object({ variant_id: UuidLike, qty: z.number().int().min(1).max(99) }))
    .min(1)
    .max(50),
});

/** create_cod_order() names the short item in the error's DETAIL (migration 0013). */
const ShortageSchema = z.object({ variant_id: UuidLike, available: z.number().int().min(0) });

function parseShortage(details: string | null | undefined) {
  try {
    return ShortageSchema.parse(JSON.parse(details ?? ""));
  } catch {
    return null; // the function before 0013 sends no DETAIL
  }
}

/**
 * Who is ordering, for the limits in place_cod_order(). Keyed hash: the database never
 * sees the address. An IPv6 customer owns a whole /64, so only that part identifies them.
 */
function clientKey(clientId: string, secret: string): string {
  let id = clientId;
  if (id.includes(":") && !id.includes(".")) {
    const [head, tail] = id.toLowerCase().split("::");
    const left = head ? head.split(":") : [];
    const right = tail ? tail.split(":") : [];
    const zeros = tail === undefined ? 0 : Math.max(0, 8 - left.length - right.length);
    id = [...left, ...Array<string>(zeros).fill("0"), ...right]
      .slice(0, 4)
      .map((group) => group.replace(/^0+(?=.)/, ""))
      .join(":");
  }
  return createHmac("sha256", secret).update(id).digest("hex");
}

export async function POST(req: NextRequest) {
  // Unauthenticated endpoint that writes to the DB — throttle per IP.
  const clientId = getClientId(req);
  const limit = rateLimit(`orders:${clientId}`, { limit: 5, windowMs: 60_000 });
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many requests" },
      { status: 429, headers: rateLimitHeaders(limit) }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = OrderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 422 });
  }

  const secret = process.env.ORDER_SERVER_SECRET;
  if (!secret) {
    console.error("[orders] ORDER_SERVER_SECRET is not set: no order can be placed");
    return NextResponse.json({ error: "ORDER_FAILED" }, { status: 500 });
  }

  const o = parsed.data;
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase.rpc("place_cod_order", {
    p_server_secret: secret,
    p_client_key:    clientKey(clientId, secret),
    p_customer_name: o.customer_name,
    p_phone:         o.phone,
    p_address:       o.address,
    p_city:          o.city,
    // Omitted rather than null — the RPC's own defaults handle absence.
    p_email:         o.email || undefined,
    p_postal_code:   o.postal_code || undefined,
    p_notes:         o.notes || undefined,
    p_governorate:   o.governorate,
    p_items:         o.items,
  });

  if (error) {
    console.error("[orders] place_cod_order failed:", error.message);

    if (error.message.includes("ORDER_LIMIT")) {
      return NextResponse.json({ error: "ORDER_LIMIT" }, { status: 429 });
    }
    if (error.message.includes("ORDER_TOO_LARGE")) {
      return NextResponse.json({ error: "ORDER_TOO_LARGE" }, { status: 422 });
    }

    // Both cases below are the customer's to fix (stale cart), not a server fault, so
    // they are 409s: a 500 here would log real traffic as a server error and show the
    // customer a generic failure for something they can act on.
    if (error.message.includes("Insufficient stock")) {
      const shortage = parseShortage(error.details);
      return NextResponse.json(
        shortage ? { error: "INSUFFICIENT_STOCK", ...shortage } : { error: "ITEM_UNAVAILABLE" },
        { status: 409 }
      );
    }
    if (error.message.includes("unavailable")) {
      return NextResponse.json({ error: "ITEM_UNAVAILABLE" }, { status: 409 });
    }
    return NextResponse.json({ error: "ORDER_FAILED" }, { status: 500 });
  }

  // The order just lowered stock_quantity, and product pages are cached for up to an
  // hour: refresh them, or the item that just sold out still looks available.
  // `{ expire: 0 }` as in api/revalidate, so the next visitor already sees the new stock.
  revalidateTag("products", { expire: 0 });

  return NextResponse.json({ ok: true, order_number: data }, { status: 201 });
}
