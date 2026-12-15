"use client";

/**
 * Uploads from the admin dashboard, shared by its editors. Browser-only. Every function
 * throws an Error whose message can be shown to the owner as it is.
 */
import { supabase } from "@/lib/supabase";
import { toBannerWebp } from "@/lib/image-client";
import { isHevc, MAX_VIDEO_BYTES, VIDEO_BUCKET, VIDEO_EXT } from "@/lib/videos";

/** Sends one already-converted WebP (lib/image-client.ts) and returns its public URL. */
export async function uploadAdminImage(webp: File, slug: string): Promise<string> {
  const body = new FormData();
  body.append("slug", slug);
  body.append("files", webp);
  const res = await fetch("/api/admin/upload", { method: "POST", body });
  const data = (await res.json().catch(() => null)) as
    | { urls?: string[]; failed?: string[]; error?: string }
    | null;
  if (!data || data.error) throw new Error(data?.error ?? `Upload failed (HTTP ${res.status}).`);
  if (!data.urls?.length) throw new Error(data.failed?.[0] ?? "Upload failed.");
  return data.urls[0];
}

const VIA_WHATSAPP = "Send the video to yourself on WhatsApp, save it from there, and upload that copy.";

/** Why this file can't be used, or null when it can. */
async function videoProblem(file: File): Promise<string | null> {
  if (!Object.hasOwn(VIDEO_EXT, file.type)) {
    return `Only MP4 and WebM videos work on every phone and computer. ${VIA_WHATSAPP}`;
  }
  if (file.size > MAX_VIDEO_BYTES) {
    return `This video is ${(file.size / 1024 / 1024).toFixed(1)} MB; the limit is 15 MB. ${VIA_WHATSAPP}`;
  }
  if (file.type === "video/mp4" && isHevc(new Uint8Array(await file.arrayBuffer()))) {
    return `This is an iPhone HEVC video, which many browsers can't play. ${VIA_WHATSAPP}`;
  }
  return null;
}

/**
 * Uploads one customer video and a still picture taken from it, for the card before it
 * plays. The still is null when the browser couldn't take one; the video is fine either
 * way, and the owner can upload a picture by hand.
 */
export async function uploadCustomerVideo(file: File): Promise<{ videoUrl: string; posterUrl: string | null }> {
  const problem = await videoProblem(file);
  if (problem) throw new Error(problem);

  const res = await fetch("/api/admin/upload-video", {
    method:  "POST",
    headers: { "Content-Type": "application/json" },
    body:    JSON.stringify({ type: file.type, size: file.size }),
  });
  const grant = (await res.json().catch(() => null)) as
    | { path?: string; token?: string; url?: string; error?: string }
    | null;
  if (!grant?.path || !grant.token || !grant.url) {
    throw new Error(grant?.error ?? `Upload failed (HTTP ${res.status}).`);
  }

  // Straight to Storage: the token is all it needs, and the file name is never reused, so
  // it can stay in browsers' caches for a year (fewer downloads from the monthly allowance).
  const { error } = await supabase.storage
    .from(VIDEO_BUCKET)
    .uploadToSignedUrl(grant.path, grant.token, file, { contentType: file.type, cacheControl: "31536000" });
  if (error) throw new Error(error.message);

  const posterUrl = await captureStill(file)
    .then((still) => (still ? uploadAdminImage(still, "storefront-customers") : null))
    .catch(() => null);
  return { videoUrl: grant.url, posterUrl };
}

/** A picture from about one second in (the first frame is often black), as a small WebP. */
async function captureStill(file: File): Promise<File | null> {
  const src = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  try {
    const loaded = once(video, "loadeddata");
    video.src = src;
    await loaded;
    const seeked = once(video, "seeked");
    video.currentTime = Math.min(1, video.duration / 2 || 0);
    await seeked;

    const canvas = document.createElement("canvas");
    canvas.width  = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx || canvas.width === 0) return null;
    ctx.drawImage(video, 0, 0);
    const png = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    return png && toBannerWebp(new File([png], "still.png", { type: "image/png" }), { maxDimension: 960, maxKB: 150 });
  } finally {
    video.removeAttribute("src");
    URL.revokeObjectURL(src);
  }
}

/** Resolves on the event; rejects on a media error or after 10 s. */
function once(video: HTMLVideoElement, event: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("timeout")), 10_000);
    video.addEventListener(event, () => { clearTimeout(timer); resolve(); }, { once: true });
    video.addEventListener("error", () => { clearTimeout(timer); reject(new Error("unreadable video")); }, { once: true });
  });
}
