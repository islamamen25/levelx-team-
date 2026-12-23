/**
 * lib/rate-limit.ts — every request limit in the app
 * ─────────────────────────────────────────────────────────────────────────────
 * Public endpoints: checkRateLimit() with one of the four limiters below. Counted in
 * Upstash Redis, so the count is shared by all server instances.
 *
 *   const rl = await checkRateLimit(checkoutLimiter, { scope: "orders" });
 *   if (!rl.success) → 429 with rateLimitHeaders(rl)
 *
 * When Upstash cannot answer (variables not set, outage, slow):
 *   - local development: the request passes, so work is never blocked;
 *   - production: the in-memory limiter below counts instead. It is weaker, because each
 *     server instance has its own count, but limits never switch off.
 *
 * Admin routes call the in-memory rateLimit() directly: requireAdmin() is what protects
 * them, and bulk work (30 uploads a minute) does not fit the public limits.
 */

import { headers } from "next/headers";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

export interface RateLimitOptions {
  /** Max requests in the window */
  limit:    number;
  /** Window duration in milliseconds */
  windowMs: number;
}

export interface RateLimitResult {
  success:   boolean;
  limit:     number;
  remaining: number;
  reset:     number;   // Unix ms
}

interface WindowEntry {
  timestamps: number[];
}

// Module-level store — survives across requests in the same Node.js process
const store = new Map<string, WindowEntry>();

// Prune entries older than 10 minutes (the longest window, contactLimiter's) every 2 minutes to prevent memory leaks
let pruneTimer: ReturnType<typeof setInterval> | null = null;
function ensurePruner() {
  if (pruneTimer) return;
  pruneTimer = setInterval(() => {
    const cutoff = Date.now() - 10 * 60_000;
    for (const [key, entry] of store) {
      entry.timestamps = entry.timestamps.filter((t) => t > cutoff);
      if (entry.timestamps.length === 0) store.delete(key);
    }
  }, 2 * 60_000);
  // Don't keep Node alive just for pruning
  if (pruneTimer.unref) pruneTimer.unref();
}

/**
 * Check and record a request against the rate limit.
 * Calling this function ALWAYS records the request (consume-on-check).
 */
export function rateLimit(key: string, opts: RateLimitOptions): RateLimitResult {
  ensurePruner();

  const now    = Date.now();
  const cutoff = now - opts.windowMs;

  let entry = store.get(key);
  if (!entry) {
    entry = { timestamps: [] };
    store.set(key, entry);
  }

  // Slide the window — drop timestamps outside it
  entry.timestamps = entry.timestamps.filter((t) => t > cutoff);

  const count   = entry.timestamps.length;
  const allowed = count < opts.limit;

  if (allowed) {
    entry.timestamps.push(now);
  }

  const oldest  = entry.timestamps[0] ?? now;

  return {
    success:   allowed,
    limit:     opts.limit,
    remaining: Math.max(0, opts.limit - entry.timestamps.length),
    reset:     oldest + opts.windowMs,
  };
}

/** Standard rate-limit response headers. Retry-After only on a refusal. */
export function rateLimitHeaders(result: RateLimitResult): Record<string, string> {
  return {
    "X-RateLimit-Limit":     String(result.limit),
    "X-RateLimit-Remaining": String(result.remaining),
    "X-RateLimit-Reset":     String(Math.ceil(result.reset / 1000)),
    ...(!result.success && {
      "Retry-After": String(Math.max(1, Math.ceil((result.reset - Date.now()) / 1000))),
    }),
  };
}

/**
 * The client's IP address.
 *
 * ⚠️ Only read headers the hosting platform sets ITSELF, overwriting whatever the client
 * sent. This function used to read `cf-connecting-ip` first, a Cloudflare header that
 * nothing on Vercel sets or strips, so any client could invent a fresh value per request
 * and get a new bucket every time (verified: 8/8 requests passed a 5/min limit).
 *
 * Vercel overwrites all three headers below. `x-vercel-forwarded-for` goes first because
 * it stays right even with a proxy in front of Vercel. On another host, check that the
 * platform overwrites the other two before relying on them.
 *
 * With none of them, everyone shares one bucket: stricter, never open.
 */
export function getClientId(req: { headers: Pick<Headers, "get"> }): string {
  const first = (name: string) => req.headers.get(name)?.split(",")[0].trim();
  return (
    first("x-vercel-forwarded-for") ||
    first("x-forwarded-for") ||
    first("x-real-ip") ||
    "127.0.0.1"
  );
}

/** An IPv6 customer owns a whole /64 and can change address inside it at will, so only
    that part identifies them. IPv4 comes back unchanged. */
export function clientNetwork(ip: string): string {
  if (!ip.includes(":") || ip.includes(".")) return ip;
  const [head, tail] = ip.toLowerCase().split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const zeros = tail === undefined ? 0 : Math.max(0, 8 - left.length - right.length);
  return [...left, ...Array<string>(zeros).fill("0"), ...right]
    .slice(0, 4)
    .map((group) => group.replace(/^0+(?=.)/, ""))
    .join(":");
}

// ── Public limiters (Upstash) ─────────────────────────────────────────────────

export interface Limiter extends RateLimitOptions {
  /** Key prefix in Redis */
  prefix: string;
}

/** Sign-in, sign-up, password reset, OTP */
export const authLimiter: Limiter       = { prefix: "levelx:rl:auth",     limit: 5,  windowMs: 60_000 };
/** Placing orders, starting payments */
export const checkoutLimiter: Limiter   = { prefix: "levelx:rl:checkout", limit: 10, windowMs: 60_000 };
/** AI and other paid APIs, search */
export const aiAndApiLimiter: Limiter   = { prefix: "levelx:rl:ai",       limit: 10, windowMs: 60_000 };
/** Contact, newsletter and support forms. No such endpoint exists yet: the home page's
    newsletter form sends nothing. Use this when one is built. */
export const contactLimiter: Limiter    = { prefix: "levelx:rl:contact",  limit: 3,  windowMs: 10 * 60_000 };

/** Upstash's own default is 5 s, too long to hold up a checkout. */
const REDIS_TIMEOUT_MS = 1_500;

// undefined = not tried yet, null = not configured
let redis: Redis | null | undefined;
const upstash = new Map<string, Ratelimit>();

function getUpstash(limiter: Limiter): Ratelimit | null {
  if (redis === undefined) {
    // The KV_* names are what Vercel's Upstash integration creates; fromEnv() reads both.
    const configured =
      (process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL) &&
      (process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN);
    redis = null;
    if (configured) {
      try {
        redis = Redis.fromEnv();
      } catch (err) {
        console.error("[rate-limit] Upstash variables are not valid:", err);
      }
    } else if (process.env.NODE_ENV === "production") {
      console.error("[rate-limit] Upstash is not configured: limits are per server instance");
    }
  }
  if (!redis) return null;

  let instance = upstash.get(limiter.prefix);
  if (!instance) {
    instance = new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(limiter.limit, `${limiter.windowMs} ms`),
      prefix:  limiter.prefix,
      timeout: REDIS_TIMEOUT_MS,
    });
    upstash.set(limiter.prefix, instance);
  }
  return instance;
}

/** Upstash could not answer. */
function withoutUpstash(limiter: Limiter, key: string): RateLimitResult {
  if (process.env.NODE_ENV === "production") return rateLimit(`${limiter.prefix}:${key}`, limiter);
  return {
    success:   true,
    limit:     limiter.limit,
    remaining: limiter.limit,
    reset:     Date.now() + limiter.windowMs,
  };
}

/**
 * Count this request against a limiter. Works in route handlers and Server Actions: the
 * client's IP is read from the current request.
 *
 * `scope` gives each action its own count, so signing up does not use up sign-in attempts.
 * `userId` is added to the IP. Pass only an ID the server has verified (auth.getUser()):
 * one taken from the request would let a client pick a new bucket each time.
 */
export async function checkRateLimit(
  limiter: Limiter,
  identifier: { scope: string; userId?: string },
): Promise<RateLimitResult> {
  const ip = clientNetwork(getClientId({ headers: await headers() }));
  const key = [identifier.scope, ip, identifier.userId].filter(Boolean).join(":");

  const instance = getUpstash(limiter);
  if (!instance) return withoutUpstash(limiter, key);

  try {
    const { success, limit, remaining, reset, reason } = await instance.limit(key);
    // On a timeout the SDK lets the request pass; count it here instead.
    if (reason === "timeout") {
      console.error("[rate-limit] Upstash timed out");
      return withoutUpstash(limiter, key);
    }
    return { success, limit, remaining: Math.max(0, remaining), reset };
  } catch (err) {
    console.error("[rate-limit] Upstash failed:", err);
    return withoutUpstash(limiter, key);
  }
}
