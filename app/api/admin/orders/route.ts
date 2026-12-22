// PATCH /api/admin/orders?id=<uuid> — change an order's status (admin only)
//
// Status is the only mutable field. Customer details and money are deliberately
// immutable: an order is a historical record, and letting the dashboard rewrite
// totals would defeat the server-side pricing in create_cod_order().

import { revalidateTag } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/supabase/require-admin";

const StatusSchema = z.object({
  status: z.enum(["pending", "confirmed", "shipped", "delivered", "cancelled"]),
});

export async function PATCH(req: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

  const body = await req.json().catch(() => null);
  const parsed = StatusSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 422 });
  }

  const { data, error } = await auth.supabase
    .from("orders")
    .update({ status: parsed.data.status })
    .eq("id", id)
    .select("id, status")
    .single();

  if (error) {
    // Un-cancelling takes the stock again (migration 0015), and it may be sold by now.
    if (error.message.includes("Insufficient stock")) {
      return NextResponse.json({ error: "INSUFFICIENT_STOCK" }, { status: 409 });
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // The orders page is uncached, but cancelling returns stock and un-cancelling takes it,
  // and product pages are cached for up to an hour.
  revalidateTag("products", { expire: 0 });
  return NextResponse.json(data);
}
