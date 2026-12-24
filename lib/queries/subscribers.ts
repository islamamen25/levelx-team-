// No 'use cache': reads the admin's session, like lib/queries/orders.ts.

import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/types";

export type SubscriberRow = Database["public"]["Tables"]["newsletter_subscribers"]["Row"];

const PAGE = 1000; // the most Supabase returns at once

/** Every newsletter email, newest first. RLS returns nothing to anyone but an admin. */
export async function getSubscribersAdmin(): Promise<SubscriberRow[]> {
  const supabase = await createSupabaseServerClient();
  const rows: SubscriberRow[] = [];

  for (;;) {
    const { data, error } = await supabase
      .from("newsletter_subscribers")
      .select("id, email, locale, created_at")
      .order("id", { ascending: false })
      .range(rows.length, rows.length + PAGE - 1);

    if (error) throw new Error(`getSubscribersAdmin: ${error.message}`);
    rows.push(...data);
    if (data.length < PAGE) return rows;
  }
}
