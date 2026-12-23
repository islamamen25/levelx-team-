// NOTE: no 'use cache' anywhere in this file — every query here reads cookies()
// through the SSR client for the session, which is illegal inside a cache
// scope (this is the bug that broke /dashboard/catalog once; see CONTEXT.md §3).
// Orders must be read live anyway: a stale order list is worse than a slow one.

import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/types";

export type OrderStatus   = Database["public"]["Enums"]["order_status"];
export type PaymentMethod = Database["public"]["Enums"]["payment_method"];

export type OrderItemRow = {
  id:           string;
  product_name: string;
  sku_code:     string | null;
  price:        number;
  qty:          number;
  product_id:   string | null;
};

export type OrderRow = Omit<Database["public"]["Tables"]["orders"]["Row"], "stock_taken" | "user_id"> & {
  order_items: OrderItemRow[];
};

/**
 * All orders, newest first, with their line items.
 *
 * RLS does the access control: the admin_all policies require is_admin(), so a
 * non-admin session simply gets an empty list rather than an error. The (admin)
 * layout already blocks non-admins from reaching this page at all.
 */
export async function getOrdersAdmin(): Promise<OrderRow[]> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("orders")
    .select(
      `id, order_number, customer_name, email, phone, address, city, governorate, postal_code,
       notes, payment_method, status, subtotal, vat, shipping, total, created_at, updated_at,
       order_items ( id, product_name, sku_code, price, qty, product_id )`
    )
    .order("created_at", { ascending: false });

  if (error) throw new Error(`getOrdersAdmin: ${error.message}`);
  return (data ?? []) as OrderRow[];
}

// ── The customer's own orders (/[locale]/orders) ──────────────────────────────

/** What the customer needs to see. Nothing internal (ids, stock_taken, sku) is read. */
export type MyOrderSummary = Pick<
  OrderRow,
  "order_number" | "status" | "total" | "created_at"
> & {
  order_items: Pick<OrderItemRow, "product_name" | "qty">[];
};

export type MyOrder = Pick<
  OrderRow,
  | "order_number" | "status" | "created_at"
  | "subtotal" | "vat" | "shipping" | "total"
  | "customer_name" | "phone" | "address" | "city" | "governorate" | "postal_code"
> & {
  order_items: Pick<OrderItemRow, "product_name" | "price" | "qty">[];
};

/**
 * One customer's orders, newest first. `userId` comes from requireCustomer().
 *
 * RLS is the access control (orders_select_own, migration 0017): another customer's id
 * here returns nothing. The filter is for admins, whose own policy shows them every order:
 * without it "My orders" would list the whole store's.
 */
export async function getMyOrders(userId: string): Promise<MyOrderSummary[]> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("orders")
    .select("order_number, status, total, created_at, order_items ( product_name, qty )")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .order("product_name", { referencedTable: "order_items" });

  if (error) throw new Error(`getMyOrders: ${error.message}`);
  return data;
}

/** One of the customer's orders. Null both when it does not exist and when it is someone
 *  else's, so the page can't tell anyone which order numbers are real. */
export async function getMyOrder(userId: string, orderNumber: string): Promise<MyOrder | null> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("orders")
    .select(
      `order_number, status, created_at, subtotal, vat, shipping, total,
       customer_name, phone, address, city, governorate, postal_code,
       order_items ( product_name, price, qty )`
    )
    .eq("user_id", userId)
    .eq("order_number", orderNumber)
    .order("product_name", { referencedTable: "order_items" })
    .maybeSingle();

  if (error) throw new Error(`getMyOrder: ${error.message}`);
  return data;
}
