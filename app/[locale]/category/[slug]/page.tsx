import Image from "next/image";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import {
  getCategoryBySlug,
  getCategoryFlat,
  getCategoryTree,
  getCategoryIdTree,
  collectCategoryDescendantIds,
} from "@/lib/queries/categories";
import type { CategoryFlat, CategoryNode } from "@/lib/queries/categories";
import { getProductsInCategories } from "@/lib/queries/products";
import { isRenderableImage } from "@/lib/images";
import { BidiName } from "@/components/ui/bidi-name";

type Props = {
  params: Promise<{ locale: string; slug: string }>;
};

// ─── generateStaticParams: يُولَّد وقت البناء لكل الأقسام ────────────────────
// لا يوجد request/locale وقت البناء — الاسم هنا غير مستخدم، فقط slug، لذا "en" آمن.
export async function generateStaticParams() {
  const categories = await getCategoryFlat("en");
  return categories.map((c) => ({ slug: c.slug }));
}

// ─── SEO Metadata ──────────────────────────────────────────────────────────────
export async function generateMetadata({ params }: Props) {
  const { locale, slug } = await params;
  const [category, t] = await Promise.all([
    getCategoryBySlug(slug, locale),
    getTranslations({ locale, namespace: "category" }),
  ]);
  if (!category) return { title: "Not Found" };
  return {
    title: `${category.name} — LevelX`,
    description: t("metaDescription", { name: category.name }),
  };
}

// ─── Breadcrumb Helper ────────────────────────────────────────────────────────
function buildCrumbs(current: CategoryFlat, all: CategoryFlat[]): CategoryFlat[] {
  const map = Object.fromEntries(all.map((c) => [c.id, c]));
  const chain: CategoryFlat[] = [];
  let node: CategoryFlat | undefined = current;
  while (node) {
    chain.unshift(node);
    node = node.parent_id ? map[node.parent_id] : undefined;
  }
  return chain;
}

// ─── الصفحة ───────────────────────────────────────────────────────────────────
export default async function CategoryPage({ params }: Props) {
  const { locale, slug } = await params;

  const [category, allCategories, tree, idTree, t] = await Promise.all([
    getCategoryBySlug(slug, locale),
    getCategoryFlat(locale),
    getCategoryTree(locale),
    getCategoryIdTree(),
    getTranslations({ locale, namespace: "category" }),
  ]);

  if (!category) notFound();

  // The clicked category plus every descendant: real inventory is tagged at leaf
  // categories, so a parent category page needs its whole subtree.
  const categoryIds = collectCategoryDescendantIds(category.id, idTree);
  const products = await getProductsInCategories(categoryIds, locale);
  const crumbs   = buildCrumbs(category, allCategories);
  const children = (tree.find((n) => n.slug === slug) ??
    tree.flatMap((n) => n.children).find((n) => n.slug === slug))?.children ?? [];

  return (
    <div className="bg-white pt-[6.5rem]">
      <div className="container-px mx-auto py-8 md:py-10 space-y-6">

        {/* Breadcrumb */}
        <nav aria-label={t("breadcrumb")}>
          <ol className="flex flex-wrap items-center gap-1 text-sm text-[var(--color-slate)]">
            <li>
              <Link href="/" locale={locale as "en" | "ar"} className="hover:text-[var(--color-ceramic)]">
                {t("home")}
              </Link>
            </li>
            {crumbs.map((crumb, i) => (
              <li key={crumb.id} className="flex items-center gap-1">
                <span className="text-[var(--color-iron)]">/</span>
                {i === crumbs.length - 1 ? (
                  <span className="text-[var(--color-ceramic)] font-semibold">{crumb.name}</span>
                ) : (
                  <Link
                    href={`/category/${crumb.slug}`}
                    locale={locale as "en" | "ar"}
                    className="hover:text-[var(--color-ceramic)]"
                  >
                    {crumb.name}
                  </Link>
                )}
              </li>
            ))}
          </ol>
        </nav>

        {/* Header */}
        <div className="flex items-baseline justify-between">
          <h1
            className="text-[var(--color-ceramic)]"
            style={{ fontSize: "clamp(1.6rem,3vw,2rem)", fontWeight: 800, letterSpacing: "-0.015em" }}
          >
            {category.name}
          </h1>
          {/* An empty category says so in the message below — no "0 products" here. */}
          {products.length > 0 && (
            <span className="text-sm text-[var(--color-slate)]">
              {t("count", { count: products.length })}
            </span>
          )}
        </div>

        {/* أقسام فرعية — إن وجدت */}
        {children.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {children.map((child: CategoryNode) => (
              <Link
                key={child.id}
                href={`/category/${child.slug}`}
                locale={locale as "en" | "ar"}
                className="rounded-full border border-[var(--color-iron)] px-4 py-1.5
                           text-sm font-medium text-[var(--color-ceramic)]
                           hover:border-[var(--color-ceramic)] transition-colors"
              >
                {child.name}
              </Link>
            ))}
          </div>
        )}

        {/* Grid المنتجات */}
        {products.length > 0 ? (
          <ul className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
            {products.map((p) => {
              // next/image throws on a host next.config doesn't allow, and this page
              // has no error boundary — so a cover it can't render gets the placeholder.
              const first = Array.isArray(p.images) ? p.images[0] : null;
              const cover = typeof first === "string" && isRenderableImage(first) ? first : null;
              return (
                <li key={p.id}>
                  <Link
                    href={p.slug ? `/products/${p.slug}` : "/products"}
                    locale={locale as "en" | "ar"}
                    className="group block bg-white border border-[var(--color-iron)]
                               rounded-2xl overflow-hidden hover:shadow-lg
                               hover:border-[var(--color-slate)] transition-all"
                  >
                    {/* صورة */}
                    <div className="relative aspect-square bg-[var(--color-surface)] overflow-hidden">
                      {cover ? (
                        <Image
                          src={cover}
                          alt={p.name}
                          fill
                          sizes="(min-width: 1024px) 25vw, (min-width: 768px) 33vw, 50vw"
                          className="object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-[var(--color-iron)]">
                          <svg className="h-12 w-12" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1}
                              d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586
                                 a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6
                                 a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                          </svg>
                        </div>
                      )}
                    </div>
                    {/* بيانات */}
                    <div className="p-3 space-y-0.5">
                      {p.brand && (
                        <p className="text-xs text-[var(--color-slate)] font-medium">{p.brand}</p>
                      )}
                      <p dir="auto" className="text-sm font-bold text-[var(--color-ceramic)] line-clamp-2 leading-snug">
                        <BidiName text={p.name} />
                      </p>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="flex flex-col items-center justify-center py-24 text-center space-y-2">
            <p className="text-[var(--color-slate)] font-medium">{t("empty", { name: category.name })}</p>
            <p className="text-sm text-[var(--color-iron)]">{t("emptyHint")}</p>
          </div>
        )}
      </div>
    </div>
  );
}
