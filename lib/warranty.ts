/**
 * A product's own warranty period, read from its specs. The catalogue writes it as free
 * text under a "Warranty" / «الضمان» key, in either language:
 *   "2 years" · "24 months" · "2-year limited" · «ضمان محدود لمدة عامين» · «سنة» · «12 شهر»
 *
 * A product can also have NO warranty: warranty_months = 0, or a spec such as "None",
 * "No warranty", «بدون ضمان», «لا يوجد». That is "none", and it wins over the store
 * default — the product page then hides its warranty row (and the "every device comes
 * with a warranty" note) instead of promising one.
 *
 * Returns null when there is no such spec or its text has no recognisable period.
 *
 * What the product page shows, first match wins (lib/queries/products.ts and the page):
 *   1. products.warranty_months — set in the dashboard or the table (migration 0011)
 *   2. this spec text, in the page's language, then the base specs
 *   3. the store default, Builder → Delivery & warranty (store_configuration)
 *   4. the generic "Warranty on every device" line
 * Whole years given in months ("24 months") come back as years.
 */
export type WarrantyPeriod = { count: number; unit: "year" | "month" };
/** A period, or "none" when the product has no warranty at all. */
export type Warranty = WarrantyPeriod | "none";

const KEY = /^(warranty|الضمان|ضمان)$/i;

// A number followed by a unit, Latin or Arabic.
const NUMBERED =
  /(\d+)\s*-?\s*(years?|yrs?|months?|mos?|سنة|سنه|سنوات|سنين|عام|أعوام|اعوام|شهر|شهور|أشهر|اشهر)/i;
// Arabic duals ("two years"), then bare singulars ("a year"), when no digit is given.
const DUAL_YEAR = /(سنتين|سنتان|عامين|عامان)/;
const DUAL_MONTH = /(شهرين|شهران)/;
// Whole words only (an optional ل/ب/و prefix aside), so «عام» does not match «طعام».
const ONE_YEAR = /(?<![\u0600-\u06FF])[لبو]?(سنة|سنه|عام)(?![\u0600-\u06FF])/;
const ONE_MONTH = /(?<![\u0600-\u06FF])[لبو]?شهر(?![\u0600-\u06FF])/;

// "No warranty" in a spec value: a bare no/none/«لا»/«بدون», or the phrase in a sentence.
const NONE_WHOLE = /^(none|no|nil|n\/a|-+|لا|بدون|لا يوجد|لا توجد|مفيش|غير متوفر)\.?$/i;
const NONE_PHRASE = /\b(no|without)\s+warranty\b|(بدون|بلا|من غير|مفيش|لا يوجد|لا يشمل)\s+(أي\s+)?ضمان/i;

function toWestern(digits: string) {
  return digits.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
}

function parse(text: string): Warranty | null {
  const t = toWestern(text).trim();
  if (NONE_WHOLE.test(t) || NONE_PHRASE.test(t)) return "none";
  const m = t.match(NUMBERED);
  if (m) {
    const count = Number(m[1]);
    if (count === 0) return "none";
    if (!Number.isFinite(count) || count < 0) return null;
    const unit = /^(y|سن|عا|أعو|اعو)/i.test(m[2]) ? "year" : "month";
    if (unit === "month" && count % 12 === 0) return { count: count / 12, unit: "year" };
    return { count, unit };
  }
  if (DUAL_YEAR.test(t)) return { count: 2, unit: "year" };
  if (DUAL_MONTH.test(t)) return { count: 2, unit: "month" };
  if (ONE_YEAR.test(t)) return { count: 1, unit: "year" };
  if (ONE_MONTH.test(t)) return { count: 1, unit: "month" };
  return null;
}

/** A period stored in months (products / store_configuration.warranty_months) as the
    unit it reads best in: 24 → 2 years, 18 → 18 months, 0 → "none" (no warranty).
    null for anything unusable, including NULL (not set). */
export function warrantyFromMonths(months: unknown): Warranty | null {
  if (typeof months !== "number" || !Number.isInteger(months) || months < 0) return null;
  if (months === 0) return "none";
  return months % 12 === 0 ? { count: months / 12, unit: "year" } : { count: months, unit: "month" };
}

/** The periods the dashboard offers (months). A fixed list, so a typo can't publish
    "120 years"; the column allows 0–120 for anything set in the table directly
    (0 = no warranty — the product form offers it as its own choice). */
export const WARRANTY_MONTH_CHOICES = [3, 6, 12, 18, 24, 36, 60] as const;

/** An admin-facing English label for a period in months: 12 → "1 year", 18 → "18 months". */
export function warrantyLabel(months: number): string {
  const w = warrantyFromMonths(months);
  if (w === "none") return "No warranty";
  if (!w) return `${months} months`;
  return `${w.count} ${w.unit}${w.count === 1 ? "" : "s"}`;
}

export function productWarranty(specs: Record<string, unknown> | null | undefined): Warranty | null {
  if (!specs) return null;
  const entry = Object.entries(specs).find(([k]) => KEY.test(k.trim()));
  return typeof entry?.[1] === "string" ? parse(entry[1]) : null;
}
