/**
 * The home page's optional sections: two cards, customer videos, big banner (2026-12-15).
 * The owner adds, repeats, hides and deletes them in the Storefront Builder.
 *
 * Client-safe on purpose: the Builder (a client component), the API's Zod schema and the
 * storefront all read the shapes, limits and "is it empty?" rule from here.
 * lib/store-config.ts can't be that place, because it holds a "use cache" function.
 */
import { isRenderableImage } from "./images";
import { isStoreVideo } from "./videos";
import type { SectionSurface } from "./surfaces";

/** A section added from the Builder's "Add section" carries one of these as `type`, next
    to its own unique `id`. The built-in sections have no `type`: their id is their kind. */
export const PROMO_KINDS = ["cards", "videos", "banner"] as const;
export type PromoKind = (typeof PROMO_KINDS)[number];

/** How an image sits in its space:
    - "contain": the whole picture, with the block's background around it. For a product
      cut-out on a transparent background.
    - "cover": the picture fills the space edge to edge, cropped if needed. For a photo. */
export type PromoImageFit = "contain" | "cover";

/** One of the two cards, or the banner. Texts per language; see pickText(). */
export interface PromoContent {
  image_url?:      string;
  image_fit?:      PromoImageFit;    // unset ⇒ "contain"
  surface?:        SectionSurface;   // unset ⇒ "light"
  heading_ar?:     string;   heading_en?:     string;
  description_ar?: string;   description_en?: string;
  cta_label_ar?:   string;   cta_label_en?:   string;   // unset ⇒ "Shop now"
  href?:           string;                               // internal path; unset ⇒ no button
}

/** One customer in the videos section. Needs a video or a photo; the rest is optional. */
export interface CustomerStory {
  video_url?:  string;   // in our own bucket only (lib/videos.ts)
  poster_url?: string;   // the still shown before play; on its own ⇒ a photo card
  name?:       string;
  quote_ar?:   string;   quote_en?: string;
  rating?:     number;   // 1–5; unset ⇒ no stars
  product_id?: string;   // what they bought; hidden while that product isn't on sale
}

/** Longest text per field, for the Builder's inputs and the API alike. */
export const PROMO_TEXT_LIMITS = { heading: 60, description: 140, cta_label: 24 } as const;
export const STORY_TEXT_LIMITS = { title: 60, name: 40, quote: 160 } as const;

export const MAX_PROMO_CARDS = 2;
export const MAX_STORIES = 12;

/** The text for `locale`, or the other language's when that one was left empty: a block
    filled in Arabic only still says something on the English page. */
export function pickText(ar: string | undefined, en: string | undefined, locale: string): string | undefined {
  const a = ar?.trim() || undefined;
  const e = en?.trim() || undefined;
  return locale === "ar" ? a ?? e : e ?? a;
}

export function hasPromoContent(c: PromoContent | undefined): c is PromoContent {
  return !!c && (
    isRenderableImage(c.image_url) ||
    !!pickText(c.heading_ar, c.heading_en, "ar") ||
    !!pickText(c.description_ar, c.description_en, "ar")
  );
}

export function hasStoryContent(s: CustomerStory): boolean {
  return isStoreVideo(s.video_url) || isRenderableImage(s.poster_url);
}

/** True when an added section has nothing to show yet. The storefront then renders
    nothing for it, and the Builder says so on the section's row. */
export function isEmptyPromoSection(s: {
  type?: PromoKind; cards?: PromoContent[]; banner?: PromoContent; stories?: CustomerStory[];
}): boolean {
  switch (s.type) {
    case "cards":  return !(s.cards ?? []).some(hasPromoContent);
    case "banner": return !hasPromoContent(s.banner);
    case "videos": return !(s.stories ?? []).some(hasStoryContent);
    default:       return false;
  }
}
