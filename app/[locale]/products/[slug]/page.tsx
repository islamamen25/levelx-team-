import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getProductBySlug, generateStaticProductParams } from "@/lib/queries/products";
import { Gallery } from "@/components/pdp/gallery";
import { ProductPanel } from "@/components/pdp/product-panel";
import { pickDiscountBadge } from "@/components/ui/discount-badge";
import { Overview } from "@/components/pdp/overview";
import { ProductImagery } from "@/components/pdp/product-imagery";
import { SpecsAccordion } from "@/components/pdp/specs-accordion";
import { SmartAddons } from "@/components/pdp/smart-addons";
import { routing } from "@/i18n/routing";
import { getStoreConfig } from "@/lib/store-config";
import { warrantyFromMonths } from "@/lib/warranty";

type Props = {
  params: Promise<{ locale: string; slug: string }>;
};

export async function generateStaticParams() {
  const slugs = await generateStaticProductParams();
  // cacheComponents: true requires at least one static param
  const effective = slugs.length > 0 ? slugs : [{ slug: "_" }];
  return routing.locales.flatMap((locale) =>
    effective.map((s) => ({ locale, slug: s.slug }))
  );
}

export async function generateMetadata({ params }: Props) {
  const { locale, slug } = await params;
  const data = await getProductBySlug(slug, locale);
  if (!data) return {};
  const { product } = data;
  // No warranty claim for a product set to "no warranty".
  const warrantyBit = data.warranty === "none" ? "" : " A warranty on every device,";
  return {
    title: `${product.name} — LevelX`,
    description: product.description
      ? product.description.slice(0, 155)
      : `Buy ${product.name} at LevelX.${warrantyBit} 30-day returns, fast delivery.`,
  };
}

export default async function ProductPage({ params }: Props) {
  const { locale, slug } = await params;
  const data = await getProductBySlug(slug, locale);
  if (!data) notFound();

  const [t, { layout, warrantyMonths }] = await Promise.all([
    getTranslations({ locale, namespace: "product" }),
    getStoreConfig(),
  ]);
  const { product, variants } = data;
  // "Bestseller" only when an admin pinned this product to the home page's
  // Bestsellers section — the same list that section already presents under that
  // name, so the badge never claims more than the storefront does.
  const isBestseller =
    layout.find((s) => s.id === "bestsellers")?.product_ids?.includes(product.id) ?? false;
  const images = (product.images as string[]) ?? [];
  const specs  = (product.specs as Record<string, string>) ?? {};
  const description = product.description?.trim() ?? "";

  return (
    <div className="bg-white pt-[6.5rem]">
      <div className="container-px mx-auto py-8 md:py-12">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_460px] lg:gap-12">
          {/* Gallery */}
          <div>
            <Gallery
              images={images}
              productName={product.name}
              badge={isBestseller ? t("bestseller") : undefined}
              // Per product: the first variant whose "Discount badge" field is filled.
              // Almost every product has one variant; see components/ui/discount-badge.tsx.
              discountBadge={pickDiscountBadge(variants)}
            />
          </div>

          {/* Buy box */}
          <div className="lg:sticky lg:top-24 lg:self-start">
            <ProductPanel product={product} variants={variants} locale={locale} warranty={data.warranty ?? warrantyFromMonths(warrantyMonths)} />
          </div>
        </div>

        {/* Overview — the full product description from the catalog */}
        {description.length > 0 && (
          <Overview description={description} label={t("overview")} />
        )}

        {/* Specs accordion */}
        {Object.keys(specs).length > 0 && (
          <div className="mt-12 max-w-2xl">
            <SpecsAccordion specs={specs} label={t("specifications")} />
          </div>
        )}

        {/* Product photos — the gallery images again, large, for scroll-to-inspect */}
        <ProductImagery images={images} productName={product.name} label={t("photos")} />

        {/* Smart Add-ons */}
        <Suspense fallback={null}>
          <SmartAddons
            productId={product.id}
            categoryId={product.category_id}
            locale={locale}
          />
        </Suspense>
      </div>
    </div>
  );
}
