"use client";

import { useTranslations } from "next-intl";
import { useRouter, usePathname } from "@/i18n/navigation";
import { useSearchParams } from "next/navigation";
import { useTransition } from "react";
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from "@/components/ui/accordion";
import { brandKey } from "@/lib/brand-logos";

interface FilterSidebarProps {
  brands: string[];
  categories: { name: string; slug: string }[];
  locale: string;
}

/** The availability checkboxes and the ?status= values they write. The condition
    checkboxes (new/excellent/good…) that sat here were removed 2026-12-14 at the
    owner's request: every listed product is one condition. */
const STATUSES = [
  { value: "in_stock", label: "filterInStock" },
  { value: "on_sale",  label: "filterOnSale" },
] as const;
// حدود EGP — القيمة القديمة كانت بالجنيه الإسترليني (£200/£500/£800) وتقارَن
// مباشرة مع عمود price بالجنيه المصري، فكل منتج كان يقع في الفئة الأخيرة.
const PRICE_PRESETS = {
  ar: [
    { label: "< 1,000 ج.م.",       min: "0",     max: "1000"  },
    { label: "1,000 – 5,000 ج.م.", min: "1000",  max: "5000"  },
    { label: "5,000 – 15,000 ج.م.", min: "5000",  max: "15000" },
    { label: "15,000+ ج.م.",       min: "15000", max: ""      },
  ],
  en: [
    { label: "< 1,000 EGP",       min: "0",     max: "1000"  },
    { label: "1,000 – 5,000 EGP", min: "1000",  max: "5000"  },
    { label: "5,000 – 15,000 EGP", min: "5000",  max: "15000" },
    { label: "15,000+ EGP",       min: "15000", max: ""      },
  ],
} as const;

export function FilterSidebar({ brands, categories, locale }: FilterSidebarProps) {
  const t = useTranslations("plp");
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [, startTransition] = useTransition();

  const activeStatuses   = (searchParams.get("status")    ?? "").split(",").filter(Boolean);
  // ?brand=jbl ticks "JBL": the results ignore case and outer spaces, so the boxes must too.
  const activeBrands     = (searchParams.get("brand")     ?? "").split(",").filter((v) => v.trim())
    .map((v) => brands.find((b) => brandKey(b) === brandKey(v)) ?? v);
  const activeCategory   = searchParams.get("category") ?? "";
  const priceMin         = searchParams.get("priceMin") ?? "";
  const priceMax         = searchParams.get("priceMax") ?? "";

  const hasFilters =
    activeStatuses.length > 0 ||
    activeBrands.length > 0 ||
    activeCategory !== "" ||
    priceMin !== "" ||
    priceMax !== "";

  /**
   * Applies every change in ONE navigation.
   *
   * This used to be a single-key `update()` and the price presets called it twice in a
   * row. Both calls rebuilt the params from the same render-time `searchParams`, so the
   * second overwrote the first: "1,000 - 5,000" produced `?priceMax=5000` with the
   * minimum silently dropped, and "15,000+" (whose max is "") cleared price filtering
   * altogether. It also meant the `active` check below could never match, so a selected
   * preset never highlighted.
   */
  function updateParams(changes: Record<string, string>) {
    const params = new URLSearchParams(searchParams.toString());
    // New filters mean a new result set: start it from its first page.
    params.delete("page");
    for (const [key, value] of Object.entries(changes)) {
      if (value) {
        params.set(key, value);
      } else {
        params.delete(key);
      }
    }
    startTransition(() => {
      router.replace(
        { pathname, query: Object.fromEntries(params.entries()) },
        { locale: locale as "en" | "ar" },
      );
    });
  }

  const update = (key: string, value: string) => updateParams({ [key]: value });

  function toggleList(key: string, active: string[], value: string) {
    const next = active.includes(value)
      ? active.filter((v) => v !== value)
      : [...active, value];
    update(key, next.join(","));
  }

  // Clears the filters, not the search they narrow down.
  function clearAll() {
    const q = searchParams.get("q");
    startTransition(() => {
      router.replace({ pathname, query: q ? { q } : {} }, { locale: locale as "en" | "ar" });
    });
  }

  return (
    <aside className="w-full">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-sm font-bold text-ceramic">{t("filters")}</h2>
        {hasFilters && (
          <button
            onClick={clearAll}
            className="text-xs font-semibold text-[var(--color-action)] hover:underline"
          >
            {t("clearFilters")}
          </button>
        )}
      </div>

      <Accordion multiple defaultValue={["category", "status", "brand", "price"]}>
        {/* ── Category ── */}
        <AccordionItem value="category">
          <AccordionTrigger>{t("filterCategory")}</AccordionTrigger>
          <AccordionContent>
            <div className="flex flex-wrap gap-2">
              {categories.map((cat) => {
                const isActive = activeCategory === cat.slug;
                return (
                  <button
                    key={cat.slug}
                    onClick={() => update("category", isActive ? "" : cat.slug)}
                    className={[
                      "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                      isActive
                        ? "border-[var(--color-action)] bg-[var(--color-action)] text-text-inverse"
                        : "border-[var(--color-iron)] text-ceramic hover:border-ceramic/60",
                    ].join(" ")}
                  >
                    {cat.name}
                  </button>
                );
              })}
            </div>
          </AccordionContent>
        </AccordionItem>

        {/* ── Availability ── */}
        <AccordionItem value="status">
          <AccordionTrigger>{t("filterStatus")}</AccordionTrigger>
          <AccordionContent>
            <div className="space-y-2">
              {STATUSES.map((s) => (
                <label key={s.value} className="flex cursor-pointer items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={activeStatuses.includes(s.value)}
                    onChange={() => toggleList("status", activeStatuses, s.value)}
                    className="h-4 w-4 rounded border-[var(--color-iron)] text-[var(--color-action)] accent-[var(--color-action)]"
                  />
                  <span className="text-sm text-ceramic">{t(s.label)}</span>
                </label>
              ))}
            </div>
          </AccordionContent>
        </AccordionItem>

        {/* ── Brand ── */}
        <AccordionItem value="brand">
          <AccordionTrigger>{t("filterBrand")}</AccordionTrigger>
          <AccordionContent>
            <div className="space-y-2">
              {brands.map((b) => (
                <label key={b} className="flex cursor-pointer items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={activeBrands.includes(b)}
                    onChange={() => toggleList("brand", activeBrands, b)}
                    className="h-4 w-4 rounded border-[var(--color-iron)] accent-[var(--color-action)]"
                  />
                  <span className="text-sm text-ceramic">{b}</span>
                </label>
              ))}
            </div>
          </AccordionContent>
        </AccordionItem>

        {/* ── Price ── */}
        <AccordionItem value="price">
          <AccordionTrigger>{t("filterPrice")}</AccordionTrigger>
          <AccordionContent>
            {/* Preset chips */}
            <div className="mb-3 flex flex-wrap gap-2">
              {PRICE_PRESETS[locale === "ar" ? "ar" : "en"].map(({ label, min, max }) => {
                const active = priceMin === min && priceMax === max;
                return (
                  <button
                    key={label}
                    onClick={() =>
                      active
                        ? updateParams({ priceMin: "", priceMax: "" }) // click again to clear
                        : updateParams({ priceMin: min, priceMax: max })
                    }
                    className={[
                      "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                      active
                        ? "border-[var(--color-action)] bg-[var(--color-action)] text-text-inverse"
                        : "border-[var(--color-iron)] text-ceramic hover:border-ceramic",
                    ].join(" ")}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
            {/* Custom range */}
            <div className="flex items-center gap-2">
              <input
                type="number"
                placeholder={t("filterPriceMin")}
                value={priceMin}
                onChange={(e) => update("priceMin", e.target.value)}
                className="w-full rounded-lg border border-[var(--color-iron)] px-3 py-2 text-sm text-ceramic focus:border-[var(--color-action)] focus:outline-none"
              />
              <span className="text-slate">–</span>
              <input
                type="number"
                placeholder={t("filterPriceMax")}
                value={priceMax}
                onChange={(e) => update("priceMax", e.target.value)}
                className="w-full rounded-lg border border-[var(--color-iron)] px-3 py-2 text-sm text-ceramic focus:border-[var(--color-action)] focus:outline-none"
              />
            </div>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </aside>
  );
}
