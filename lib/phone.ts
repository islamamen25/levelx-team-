/**
 * Egyptian mobile numbers, for checkout (browser) and /api/orders (server).
 *
 * Accepts 11 digits starting with 010, 011, 012 or 015 (the four networks; nothing else is
 * in use), with or without +20 in front, however people actually type or paste them: spaces, dashes, brackets, Arabic-Indic digits, and the
 * invisible direction marks phones add when a number is copied. Returns 01XXXXXXXXX, so
 * every stored number looks the same, or null when it isn't one.
 */
export function normalizeEgyptMobile(input: string): string | null {
  const compact = input
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\s\p{Cf}().-]/gu, "");

  if (/^(?:\+20)?01[0125]\d{8}$/.test(compact)) return compact.slice(-11);
  if (/^\+201[0125]\d{8}$/.test(compact)) return `0${compact.slice(-10)}`;
  return null;
}
