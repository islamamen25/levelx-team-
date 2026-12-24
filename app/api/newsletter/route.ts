// POST /api/newsletter — save an email from the home page's sign-up form
//
// subscribe_newsletter() only answers to ORDER_SERVER_SECRET, so the list can't be filled
// around this route (migration 0018). The answer is the same whether or not the email was
// already saved: otherwise anyone could check who signed up.

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit, contactLimiter, rateLimitHeaders } from "@/lib/rate-limit";
import { createSupabasePublicClient } from "@/lib/supabase/server";

const SubscribeSchema = z.object({
  email:  z.string().trim().toLowerCase().max(200).pipe(z.email()),
  locale: z.enum(["ar", "en"]),
});

export async function POST(req: NextRequest) {
  const limit = await checkRateLimit(contactLimiter, { scope: "newsletter" });
  if (!limit.success) {
    return NextResponse.json(
      { error: "Too many requests" },
      { status: 429, headers: rateLimitHeaders(limit) }
    );
  }

  const parsed = SubscribeSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "INVALID_EMAIL" }, { status: 422 });
  }

  const secret = process.env.ORDER_SERVER_SECRET;
  if (!secret) {
    console.error("[newsletter] ORDER_SERVER_SECRET is not set: no email can be saved");
    return NextResponse.json({ error: "SUBSCRIBE_FAILED" }, { status: 500 });
  }

  const { error } = await createSupabasePublicClient().rpc("subscribe_newsletter", {
    p_server_secret: secret,
    p_email:         parsed.data.email,
    p_locale:        parsed.data.locale,
  });
  if (error) {
    console.error("[newsletter] subscribe_newsletter failed:", error.message);
    return NextResponse.json({ error: "SUBSCRIBE_FAILED" }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
