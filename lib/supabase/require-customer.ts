import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * The signed-in customer's id, for a page that is only theirs. Anyone else goes to the
 * sign-in page and comes back to `path` ("/orders") afterwards.
 *
 * getUser() asks Supabase Auth, so an edited or expired cookie does not pass.
 */
export async function requireCustomer(locale: string, path: string): Promise<string> {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    redirect(`/${locale}/login?next=${encodeURIComponent(`/${locale}${path}`)}`);
  }
  return user.id;
}
