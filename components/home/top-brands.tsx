import { getProductsFiltered, orderByIds } from "@/lib/queries/products";
import { TopBrandsCarousel, type BrandOverride } from "@/components/home/top-brands-carousel";

interface TopBrandsProps {
  locale: string;
  imageUrl?: string;
  showImageMobile?: boolean;
  brands?: BrandOverride[];
  /** Builder "Pick Products" pins — non-empty ⇒ show exactly these, in this order,
      instead of the automatic pageSize:8 fetch below. */
  productIds?: string[];
}

export async function TopBrands({ locale, imageUrl, showImageMobile, brands, productIds }: TopBrandsProps) {
  const pinned  = (productIds?.length ?? 0) > 0;
  const results = pinned
    ? orderByIds(await getProductsFiltered({ locale, ids: productIds }), productIds!)
    : await getProductsFiltered({ locale, pageSize: 8 });

  return <TopBrandsCarousel products={results} locale={locale} imageUrl={imageUrl} showImageMobile={showImageMobile} brands={brands} />;
}
