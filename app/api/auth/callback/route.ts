import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { sanitizeNextPath } from "@/lib/safe-redirect";
import { authLimiter, checkRateLimit } from "@/lib/rate-limit";
import { routing } from "@/i18n/routing";

// Not locale-scoped — same as every other route under app/api (see
// CLAUDE.md §4). That matters here specifically: proxy.ts's matcher excludes
// "api", so next-intl's middleware never tries to inject a locale prefix into
// this path. If this lived under app/[locale]/, the OAuth provider's
// callback hit would race the locale-detection redirect.
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = sanitizeNextPath(searchParams.get("next"), "/");

  if (code) {
    // A redirect, not a 429: this is a page the customer's browser is opening.
    const { success } = await checkRateLimit(authLimiter, { scope: "callback" });
    if (!success) {
      return NextResponse.redirect(`${origin}/login?${new URLSearchParams({ error: "rate", next })}`);
    }

    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${origin}${next}`);
    }
  }

  // The link in the sign-up email. The exchange above only works in the browser that signed
  // up, and the email is often opened in another one (the Gmail app, after signing up inside
  // Facebook). Supabase confirms the address before it sends anyone here with a code, so
  // the account is ready and all that is left is to sign in.
  // Without a code the link was too old or already used, sometimes by the mail app itself.
  if (searchParams.get("flow") === "signup") {
    const locale = routing.locales.find((l) => next === `/${l}` || next.startsWith(`/${l}/`));
    const query = new URLSearchParams(code ? { confirmed: "1", next } : { error: "link", next });
    return NextResponse.redirect(`${origin}${locale ? `/${locale}` : ""}/login?${query}`);
  }

  // proxy.ts adds the default locale prefix on the next request, so a bare
  // "/login" here is enough — it does not need to know which locale the user
  // was on.
  return NextResponse.redirect(`${origin}/login?error=oauth`);
}
