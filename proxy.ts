import { NextResponse, type NextRequest } from "next/server";
import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";

const localeMiddleware = createMiddleware(routing);

/**
 * Names that attack tools send by default. A user agent is trivial to fake, so this only
 * drops lazy scans before they cost anything; the rate limits and requireAdmin() are the
 * protection. curl, python-requests and the like stay out: honest scripts use them too.
 */
const ATTACK_TOOLS =
  /sqlmap|nikto|nuclei|masscan|zgrab|nmap|wpscan|gobuster|dirbuster|feroxbuster|ffuf|acunetix|nessus|openvas|havij/i;

export default function proxy(request: NextRequest) {
  if (request.nextUrl.pathname.startsWith("/api/")) {
    const userAgent = request.headers.get("user-agent")?.trim();
    if (!userAgent || ATTACK_TOOLS.test(userAgent)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    return NextResponse.next();
  }
  return localeMiddleware(request);
}

export const config = {
  matcher: [
    // All page routes — exclude API routes, _next, static files
    "/((?!api|_next|_vercel|.*\\..*).*)",
    // Every API route except the ones other servers call, often with no user agent. Those
    // check their own secret or signature: put new ones under /api/webhooks/.
    "/api/((?!revalidate|webhooks/).*)",
  ],
};
