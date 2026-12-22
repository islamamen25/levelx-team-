/**
 * The one rule for "a path on this site": used for the `next` value after sign-in and for
 * the links an admin types in the Builder (the form and its API).
 *
 * Checking only for a leading "//" is not enough. Browsers read "\" as "/" and drop tabs
 * and newlines, so "/\evil.com" and "/<tab>/evil.com" both open evil.com. The path is also
 * checked decoded, in case something on the way decodes "%5C" or "%2F" before using it.
 * Only the path part gets the strict check: a query string may hold any encoded text.
 */
export function isInternalPath(value: string | null | undefined): value is string {
  if (!value || !value.startsWith("/")) return false;
  if (hasControlChar(value)) return false;

  let path = value.split(/[?#]/, 1)[0];
  // Decoded until it stops changing, so "%255C" is caught too.
  for (let i = 0; i < 5; i++) {
    if (path.includes("\\") || path.includes("//") || hasControlChar(path)) return false;
    let decoded: string;
    try {
      decoded = decodeURIComponent(path);
    } catch {
      return false; // broken encoding, such as "/%zz"
    }
    if (decoded === path) return true;
    path = decoded;
  }
  return false; // encoded over and over: nothing on this site links like that
}

function hasControlChar(s: string): boolean {
  return /[\u0000-\u001f\u007f]/.test(s);
}

/**
 * `next` comes from a query string or hidden form field the browser controls, in the OAuth
 * callback (`app/api/auth/callback/route.ts`), the login page and the password actions
 * (`lib/auth-actions.ts`). Anything but a path on this site would turn a successful login
 * into an open redirect, so it becomes `fallback`.
 */
export function sanitizeNextPath(raw: string | null | undefined, fallback: string): string {
  return isInternalPath(raw) ? raw : fallback;
}
