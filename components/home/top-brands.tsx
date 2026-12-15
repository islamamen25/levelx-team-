import { getBrandsForCategory, getProductsFiltered, orderByIds } from "@/lib/queries/products";
import { TopBrandsCarousel } from "@/components/home/top-brands-carousel";
import { brandTiles, DEFAULT_BRAND_LOGO_SIZE, type BrandLogoSize } from "@/lib/brand-logos";
import type { BrandOverride } from "@/lib/store-config";

interface TopBrandsProps {
  locale: string;
  imageUrl?: string;
  showImageMobile?: boolean;
  /** Builder's own brands. Empty/absent ⇒ the built-in row. */
  brands?: BrandOverride[];
  /** Builder → Logo size, for the whole row. */
  logoSize?: BrandLogoSize;
  /** Builder "Pick Products" pins — non-empty ⇒ show exactly these, in this order,
      instead of the automatic pageSize:8 fetch below. */
  productIds?: string[];
}

export async function TopBrands({ locale, imageUrl, showImageMobile, brands, logoSize = DEFAULT_BRAND_LOGO_SIZE, productIds }: TopBrandsProps) {
  const pinned  = (productIds?.length ?? 0) > 0;
  const [results, storeBrands] = await Promise.all([
    pinned
      ? getProductsFiltered({ locale, ids: productIds }).then((items) => orderByIds(items, productIds!))
      : getProductsFiltered({ locale, pageSize: 8 }),
    getBrandsForCategory(),
  ]);

  return (
    <TopBrandsCarousel
      products={results}
      locale={locale}
      imageUrl={imageUrl}
      showImageMobile={showImageMobile}
      brands={brandTiles(brands, storeBrands)}
      logoSize={logoSize}
    />
  );
}
