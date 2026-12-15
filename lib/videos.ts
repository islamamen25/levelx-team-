/**
 * Customer videos for the home page: where they live and which files are accepted.
 * Client-safe: the Builder checks a file before uploading it, the API route and the
 * storefront check again.
 *
 * The limits come from the Supabase free plan: 1 GB of storage and 5 GB of cached egress a
 * month, shared with every product image. A 5 MB video is about 1,000 plays a month. Hence
 * a small file limit here, and no loading before the visitor presses play
 * (components/home/customer-stories-carousel.tsx).
 */

/** Public bucket, created by migration 0012. Only admins can add to it. */
export const VIDEO_BUCKET = "customer-videos";

/** Also the bucket's own file_size_limit and allowed_mime_types: change both together. */
export const MAX_VIDEO_BYTES = 15 * 1024 * 1024;
export const VIDEO_EXT: Record<string, string> = { "video/mp4": "mp4", "video/webm": "webm" };

/** True for a video in our own bucket. Anything else is never played: the store doesn't
    stream from hosts it doesn't control. */
export function isStoreVideo(src: string | null | undefined): src is string {
  if (!src) return false;
  let url: URL;
  try {
    url = new URL(src);
  } catch {
    return false;
  }
  return (
    url.protocol === "https:" &&
    url.hostname.endsWith(".supabase.co") &&
    url.pathname.startsWith(`/storage/v1/object/public/${VIDEO_BUCKET}/`)
  );
}

/**
 * The codec of each track in an MP4, as its four-letter code: "avc1" (H.264), "hvc1" or
 * "hev1" (HEVC), "mp4a" (sound)… Read from the sample description boxes:
 * `stsd` · version (4 bytes) · entry count (4) · entry size (4) · codec (4).
 */
export function mp4Codecs(bytes: Uint8Array): string[] {
  const codecs: string[] = [];
  const S = 0x73, T = 0x74, D = 0x64;
  for (let i = 0; i + 20 <= bytes.length; i++) {
    if (bytes[i] !== S || bytes[i + 1] !== T || bytes[i + 2] !== S || bytes[i + 3] !== D) continue;
    const code = String.fromCharCode(...bytes.subarray(i + 16, i + 20));
    if (/^[\w ]{4}$/.test(code)) codecs.push(code);
  }
  return codecs;
}

/** iPhones record in HEVC by default. It plays in Safari, but in many other browsers the
    visitor would get sound with a black picture, or nothing. */
export function isHevc(bytes: Uint8Array): boolean {
  return mp4Codecs(bytes).some((c) => c === "hvc1" || c === "hev1" || c === "dvh1" || c === "dvhe");
}
