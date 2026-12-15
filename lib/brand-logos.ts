/**
 * The home page's brand-logo tiles: the Top Brands row, and the row above the deals when
 * the owner sets it to brand logos (2026-12-15).
 *
 * Client-safe on purpose: the Builder, the API's Zod schema and the storefront all read
 * the sizes and limits from here (lib/store-config.ts holds a "use cache" function).
 */
import type { BrandOverride } from "./store-config";

/** A row's logo size. The tile grows with the logo, so a big logo still has air around it. */
export const BRAND_LOGO_SIZE_KEYS = ["sm", "md", "lg", "xl"] as const;
export type BrandLogoSize = (typeof BRAND_LOGO_SIZE_KEYS)[number];

/** Pixels: the square tile, and the logo image's box inside it at 100% zoom. */
export const BRAND_LOGO_SIZES: Record<BrandLogoSize, { tile: number; logo: number }> = {
  sm: { tile: 72,  logo: 44 },
  md: { tile: 88,  logo: 64 },
  lg: { tile: 108, logo: 84 },
  xl: { tile: 132, logo: 106 },
};

export const DEFAULT_BRAND_LOGO_SIZE: BrandLogoSize = "md";

/** One logo's own zoom, in percent. Uploaded logos carry very different amounts of blank
    space around the mark, so one size for the row can't make them look alike. */
export const LOGO_ZOOM = { min: 50, max: 200, step: 5, initial: 100 } as const;

/** What the row above the deals shows.
    icons  — categories (or the owner's own chips) with an icon or photo
    names  — the same chips as text only
    brands — the Top Brands section's logos, linking to each brand's products
    hidden — nothing, on any screen */
export const CHIPS_STYLES = ["icons", "names", "brands", "hidden"] as const;
export type ChipsStyle = (typeof CHIPS_STYLES)[number];

/** What makes two typed brand names the same brand: "jbl " is JBL. */
export function brandKey(name: string): string {
  return name.trim().toLowerCase();
}

/** Shown while the owner hasn't added brands of their own in the Builder. */
const BUILT_IN_BRANDS = ["Apple", "Samsung", "Sony", "Google", "Dell", "Dyson", "Nintendo", "Bose"];

export interface BrandTile extends BrandOverride {
  /** The brand as the products spell it, for the /products?brand= link. */
  filter: string;
}

/**
 * The tiles to show: the owner's list, or the built-in row when it is empty.
 *
 * Names here are typed by hand ("jbl ", "belkin"), so each is matched to the store's own
 * spelling for its link.
 */
export function brandTiles(brands: BrandOverride[] | undefined, storeBrands: string[]): BrandTile[] {
  const list: BrandOverride[] = brands?.length ? brands : BUILT_IN_BRANDS.map((name) => ({ name }));
  return list.map((b) => {
    const name = b.name.trim();
    const filter = storeBrands.find((s) => brandKey(s) === brandKey(name)) ?? name;
    return { ...b, name, filter };
  });
}
