import { getTranslations } from "next-intl/server";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

interface PaginationProps {
  locale: string;
  page: number;
  pageCount: number;
  /** The listing's current query string (filters), carried onto every page link. */
  query: Record<string, string>;
}

/** 1 … 4 5 6 … 12 — first, last, and the current page's neighbours. A gap of a single
    page shows that page instead ("1 2 3 4", not "1 2 … 4"): "…" there hides nothing. */
function pageList(current: number, count: number): (number | "gap")[] {
  const keep = new Set([1, count, current - 1, current, current + 1]);
  const out: (number | "gap")[] = [];
  for (let n = 1; n <= count; n++) {
    if (keep.has(n) || (keep.has(n - 1) && keep.has(n + 1))) out.push(n);
    else if (out[out.length - 1] !== "gap") out.push("gap");
  }
  return out;
}

const STEP = "inline-flex h-10 items-center gap-1 rounded-full px-4 text-sm font-semibold";
const NUMBER = "inline-flex h-10 min-w-10 items-center justify-center rounded-full px-3 text-sm font-semibold";

export async function Pagination({ locale, page, pageCount, query }: PaginationProps) {
  if (pageCount <= 1) return null;
  const t = await getTranslations({ locale, namespace: "plp" });

  // Page 1 has no ?page= so it shares one URL with the unpaged listing.
  const hrefFor = (n: number) => {
    const q: Record<string, string> = { ...query };
    delete q.page;
    if (n > 1) q.page = String(n);
    return { pathname: "/products" as const, query: q };
  };
  const linkLocale = locale as "en" | "ar";

  const prev = page > 1 ? page - 1 : null;
  const next = page < pageCount ? page + 1 : null;

  return (
    <nav aria-label={t("pagination")} className="mt-10 flex flex-wrap items-center justify-center gap-2">
      {prev ? (
        <Link href={hrefFor(prev)} locale={linkLocale} className={cn(STEP, "hover:bg-bg-card")}>
          <ChevronLeft className="h-4 w-4 rtl:rotate-180" aria-hidden />
          {t("pagePrev")}
        </Link>
      ) : (
        <span aria-disabled className={cn(STEP, "text-text-muted opacity-50")}>
          <ChevronLeft className="h-4 w-4 rtl:rotate-180" aria-hidden />
          {t("pagePrev")}
        </span>
      )}

      <ol className="flex items-center gap-1">
        {pageList(page, pageCount).map((n, i) =>
          n === "gap" ? (
            <li key={`gap-${i}`} aria-hidden className="px-1 text-text-muted">…</li>
          ) : (
            <li key={n}>
              {n === page ? (
                <span aria-current="page" aria-label={t("pageN", { n })} className={cn(NUMBER, "bg-text-primary text-text-inverse")}>
                  {n}
                </span>
              ) : (
                <Link
                  href={hrefFor(n)}
                  locale={linkLocale}
                  aria-label={t("pageN", { n })}
                  className={cn(NUMBER, "border border-border-strong hover:bg-bg-card")}
                >
                  {n}
                </Link>
              )}
            </li>
          ),
        )}
      </ol>

      {next ? (
        <Link href={hrefFor(next)} locale={linkLocale} className={cn(STEP, "hover:bg-bg-card")}>
          {t("pageNext")}
          <ChevronRight className="h-4 w-4 rtl:rotate-180" aria-hidden />
        </Link>
      ) : (
        <span aria-disabled className={cn(STEP, "text-text-muted opacity-50")}>
          {t("pageNext")}
          <ChevronRight className="h-4 w-4 rtl:rotate-180" aria-hidden />
        </span>
      )}
    </nav>
  );
}
