import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getClientIp } from "@/lib/get-client-ip";
import { rateLimit, rateLimitHeaders } from "@/lib/rate-limit";
import { requireAdmin } from "@/lib/supabase/require-admin";
import { MAX_VIDEO_BYTES, VIDEO_BUCKET, VIDEO_EXT } from "@/lib/videos";

/**
 * Permission to upload one customer video (Storefront Builder → a "Customer videos"
 * section).
 *
 * Images go through app/api/admin/upload, which receives the file itself. A video can't:
 * Vercel refuses request bodies over 4.5 MB. So this route only checks that the caller is
 * an admin and returns a signed, single-file upload token; the browser then sends the
 * video straight to Supabase Storage (lib/admin-upload.ts). The bucket enforces the size
 * and type limits on the file that actually arrives.
 */

const RL = { limit: 10, windowMs: 60_000 } as const;

const Body = z.object({
  type: z.string().refine((t) => Object.hasOwn(VIDEO_EXT, t), "Only MP4 and WebM videos are supported."),
  size: z.number().int().positive().max(MAX_VIDEO_BYTES, "The video is over the 15 MB limit."),
});

export async function POST(req: NextRequest) {
  const rl = rateLimit(`upload-video:${getClientIp(req)}`, RL);
  if (!rl.success) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429, headers: rateLimitHeaders(rl) });
  }

  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid request" }, { status: 400 });
  }

  const bucket = auth.supabase.storage.from(VIDEO_BUCKET);
  const path = `home/${crypto.randomUUID()}.${VIDEO_EXT[parsed.data.type]}`;
  const { data, error } = await bucket.createSignedUploadUrl(path);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({
    path:  data.path,
    token: data.token,
    url:   bucket.getPublicUrl(path).data.publicUrl,
  });
}
