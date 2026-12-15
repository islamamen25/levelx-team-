import { getTranslations } from "next-intl/server";
import { getProductsFiltered } from "@/lib/queries/products";
import { isRenderableImage } from "@/lib/images";
import { isStoreVideo } from "@/lib/videos";
import { hasStoryContent, pickText, type CustomerStory } from "@/lib/promo";
import { CustomerStoriesCarousel, type StoryItem } from "@/components/home/customer-stories-carousel";

interface CustomerStoriesProps {
  locale: string;
  /** The section's id: two of these sections on one page need different heading ids. */
  sectionId: string;
  stories?: CustomerStory[];
  titleAr?: string;
  titleEn?: string;
}

/** The optional "customer videos" section (Storefront Builder → Add section). */
export async function CustomerStories({ locale, sectionId, stories, titleAr, titleEn }: CustomerStoriesProps) {
  const shown = (stories ?? []).filter(hasStoryContent);
  if (shown.length === 0) return null;

  const t = await getTranslations({ locale, namespace: "home" });

  // The products they bought, with today's name and photo. One that is no longer on sale
  // isn't returned, and its card simply has no product row.
  const ids = [...new Set(shown.map((s) => s.product_id).filter((id): id is string => !!id))];
  const products = ids.length > 0 ? await getProductsFiltered({ locale, ids }) : [];
  const byId = new Map(products.map(({ product }) => [product.id, product]));

  const items: StoryItem[] = shown.map((s) => {
    const product = s.product_id ? byId.get(s.product_id) : undefined;
    const image = (product?.images as string[] | undefined)?.[0];
    return {
      video:  isStoreVideo(s.video_url) ? s.video_url : undefined,
      poster: isRenderableImage(s.poster_url) ? s.poster_url : undefined,
      name:   s.name?.trim() || undefined,
      quote:  pickText(s.quote_ar, s.quote_en, locale),
      rating: s.rating,
      product: product?.slug
        ? { name: product.name, slug: product.slug, image: isRenderableImage(image) ? image : undefined }
        : undefined,
    };
  });

  return (
    <CustomerStoriesCarousel
      locale={locale}
      titleId={`${sectionId}-title`}
      title={pickText(titleAr, titleEn, locale) ?? t("storiesTitle")}
      items={items}
    />
  );
}
