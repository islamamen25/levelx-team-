/**
 * lib/get-client-ip.ts — who is making this request, for rate limits.
 */

import { BlockList, isIP } from "node:net";

/** Cloudflare's servers: https://www.cloudflare.com/ips/ (copied 2026-12-23). If Cloudflare
    adds a range, visitors coming through it share a limit until it is added here. */
const CLOUDFLARE_RANGES = [
  "173.245.48.0/20", "103.21.244.0/22", "103.22.200.0/22", "103.31.4.0/22",
  "141.101.64.0/18", "108.162.192.0/18", "190.93.240.0/20", "188.114.96.0/20",
  "197.234.240.0/22", "198.41.128.0/17", "162.158.0.0/15", "104.16.0.0/13",
  "104.24.0.0/14", "172.64.0.0/13", "131.0.72.0/22",
  "2400:cb00::/32", "2606:4700::/32", "2803:f800::/32", "2405:b500::/32",
  "2405:8100::/32", "2a06:98c0::/29", "2c0f:f248::/32",
];

const cloudflare = new BlockList();
for (const range of CLOUDFLARE_RANGES) {
  const [address, bits] = range.split("/");
  cloudflare.addSubnet(address, Number(bits), address.includes(":") ? "ipv6" : "ipv4");
}

function isCloudflare(ip: string): boolean {
  const version = isIP(ip);
  return version !== 0 && cloudflare.check(ip, version === 6 ? "ipv6" : "ipv4");
}

/**
 * The client's IP address.
 *
 * ⚠️ `cf-connecting-ip` is read ONLY when the connection really comes from Cloudflare.
 * Vercel does not remove that header, so on a direct visit (levelx-team.vercel.app is always
 * reachable directly) anyone can send a fresh value per request and get a new bucket every
 * time. This happened: 8/8 requests passed a 5/min limit.
 *
 * The other three are overwritten by Vercel with the address that connected to it, so a
 * client cannot forge them. On another host, check that before relying on them.
 *
 * With none of them, everyone shares one bucket: stricter, never open.
 */
export function getClientIp(req: { headers: Pick<Headers, "get"> }): string {
  const first = (name: string) => req.headers.get(name)?.split(",")[0].trim();
  const connecting =
    first("x-vercel-forwarded-for") ||
    first("x-real-ip") ||
    first("x-forwarded-for") ||
    "127.0.0.1";

  const viaCloudflare = first("cf-connecting-ip");
  return viaCloudflare && isIP(viaCloudflare) && isCloudflare(connecting)
    ? viaCloudflare
    : connecting;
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
