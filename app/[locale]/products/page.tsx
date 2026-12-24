import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getCategoryFlat } from "@/lib/queries/categories";
import { getProductsPage, getBrandsForCategory } from "@/lib/queries/products";
import { searchProductsPage } from "@/lib/queries/search";
import { ProductCard } from "@/components/plp/product-card";
import { FilterSidebar } from "@/components/plp/filter-sidebar";
import { Pagination } from "@/components/plp/pagination";
import { cn } from "@/lib/utils";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function str(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "plp" });
  return { title: `${t("title")} — LevelX`, description: t("subtitle") };
}

export default async function ProductsPage({ params, searchParams }: Props) {
  const { locale } = await params;
  const sp = await searchParams;
  const t  = await getTranslations({ locale, namespace: "plp" });

  // ?q= — what was typed in the header's search bar.
  const search       = str(sp.q)?.trim().slice(0, 100) ?? "";
  const categorySlug = str(sp.category);
  // The sidebar writes comma lists (brand=Apple,Sony). Taking only [0] here meant the
  // second checkbox rendered as ticked while the results silently ignored it.
  const list = (v: string | string[] | undefined) =>
    str(v)?.split(",").map((s) => s.trim()).filter(Boolean) ?? [];
  const selectedBrands     = list(sp.brand);
  // ?status=in_stock,on_sale — the sidebar's availability checkboxes. (This used to
  // be ?condition=…; the condition filter was removed 2026-12-14 and an old link's
  // ?condition is simply ignored.)
  const status       = list(sp.status);
  const priceMin     = parseFloat(str(sp.priceMin) ?? "") || undefined;
  const priceMax     = parseFloat(str(sp.priceMax) ?? "") || undefined;
  const page         = parseInt(str(sp.page) ?? "", 10) || 1;

  const filters = {
    locale,
    page,
    categorySlug,
    brands: selectedBrands,
    inStock: status.includes("in_stock"),
    onSale:  status.includes("on_sale"),
    priceMin,
    priceMax,
  };

  const [{ items: results, total, page: shownPage, pageSize }, allCategories, brands] = await Promise.all([
    search ? searchProductsPage(search, filters) : getProductsPage(filters),
    getCategoryFlat(locale),
    getBrandsForCategory(categorySlug),
  ]);

  const categories = allCategories.map((c) => ({ name: c.name, slug: c.slug }));

  // The filters as they stand, carried onto every page link.
  const query: Record<string, string> = {};
  for (const [key, value] of Object.entries(sp)) {
    const v = str(value);
    if (v) query[key] = v;
  }

  return (
    <div className="bg-white pt-[6.5rem]">
      <div className="container-px mx-auto py-8 md:py-10">
        {/* Header */}
        <div className="mb-8">
          <h1
            className="mb-1 text-ceramic"
            style={{ fontSize: "clamp(1.6rem, 3vw, 2rem)", fontWeight: 800, letterSpacing: "-0.015em" }}
          >
            {search ? t("searchTitle", { query: search }) : t("title")}
          </h1>
          <p className="text-sm text-slate">
            {t("resultsCount", { count: total })}
          </p>
        </div>

        {/* Two-column layout */}
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[260px_1fr]">
          {/* Sidebar. After a search, phones show the products first and the filters under
              them: the whole filter list would otherwise stand before the first result. */}
          <div className={cn("lg:sticky lg:top-24 lg:self-start", search && "max-lg:order-last")}>
            <FilterSidebar brands={brands} categories={categories} locale={locale} />
          </div>

          {/* Grid */}
          <div>
            {results.length === 0 ? (
              <div className="py-20 text-center text-slate">
                <p>{search ? t("noSearchResults", { query: search }) : t("noResults")}</p>
                {search && (
                  <Link
                    href="/products"
                    locale={locale as "en" | "ar"}
                    className="mt-3 inline-block text-sm font-semibold text-text-primary underline underline-offset-4 hover:no-underline"
                  >
                    {t("browseAll")}
                  </Link>
                )}
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
                  {results.map(({ product, variants }) => (
                    <ProductCard key={product.id} product={product} variants={variants} locale={locale} />
                  ))}
                </div>
                <Pagination
                  locale={locale}
                  page={shownPage}
                  pageCount={Math.ceil(total / pageSize)}
                  query={query}
                />
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
