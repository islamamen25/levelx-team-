import { cacheLife, cacheTag } from "next/cache";
import { type DeliveryConfig, DEFAULT_DELIVERY, normaliseDelivery } from "./delivery";

/**
 * Server-side utility — fetches store_configuration from Supabase.
 * Used by the locale layout (theme injection) and home page (section order).
 * Always returns a safe default so the site never breaks if Supabase is down.
 */

export interface ThemeConfig {
  primary:   string;
  secondary: string;
  accent:    string;
  surface:   string;
  radius:    string;
  /** LEGACY, no effect since 2026-12-15: the "Add to cart" colours are fixed
      (lib/cart-button.ts). Kept so saved themes still load and re-save. */
  cart_button?: SavedCartButton;
  /** The example text in the header's search bar, per language. Kept here because `theme`
      is free-form JSON, so it needed no new column. Unset or "" ⇒ messages/*.json. */
  search_hint_ar?: string;
  search_hint_en?: string;
}

// Cart-button styles and section backgrounds live in ./surfaces (client-safe) and are
// re-exported here so server code can keep importing from this module.
export {
  cartButtonStyle, nearestSurface, sectionSurface,
  type CartButtonStyle, type SavedCartButton, type SectionSurface,
} from "./surfaces";
import { CART_BUTTON_VARS, cartButtonStyle, type SavedCartButton, type SectionSurface } from "./surfaces";
import type { CustomerStory, PromoContent, PromoKind } from "./promo";
import type { BrandLogoSize, ChipsStyle } from "./brand-logos";

/** One row in the Builder's "Brands" editor (`brands` section only). */
export interface BrandOverride {
  name:        string;
  logo_url?:   string;
  /** Name caption below the logo. Defaults to shown (undefined ⇒ true) so rows saved
      before this field existed keep their current look. */
  show_label?: boolean;
  /** This logo's own zoom in percent (LOGO_ZOOM in lib/brand-logos.ts). Unset ⇒ 100. */
  logo_scale?: number;
}

/** One row in the Builder's "Category tiles" editor (`categories` section only). */
export interface CategoryTileOverride {
  category_slug: string;
  label?:        string;
  sublabel?:     string;   // e.g. "Below EGP 399" — promo copy, not a category property
  image_url?:    string;
  /** LEGACY, not read since 2026-12: the old icon-badge colour. The Builder drops it on
      the next save. */
  accent_color?: string;
  /** The tile's frame, in the "featured" layout only. Unset ⇒ the first tile is
      "featured" and the rest are "square" — the layout before this option existed. */
  frame?: TileFrame;
  /** The tile's background, a fixed choice, in the "featured" layout only. Unset ⇒ a
      featured tile follows the section's `featured_surface`; any other tile follows its
      `tile_background`. */
  surface?: SectionSurface;
  /** LEGACY (2026-12-14, a few hours): a free hex background. Read as the nearest
      `surface` (nearestSurface) until the Builder next saves the section. */
  bg_color?: string;
}

/** Frame of one home-page category tile.
 *  square   — one cell
 *  rect     — two cells wide (a landscape rectangle)
 *  circle   — round photo, name underneath
 *  featured — the big 2×2 card with a badge; any number of tiles may use it, or none */
export type TileFrame = "square" | "rect" | "circle" | "featured";

export type TileShape = "square" | "rounded" | "circle";

/** One row in the Builder's "Chips" editor (`featured` section only) — the small filter
    row above the deals carousel. Empty list ⇒ today's automatic category-based chips. */
export interface FeaturedChipOverride {
  label?:     string;   // shown below the icon/photo; omit to show none (icon/photo only)
  image_url?: string;   // photo instead of the default Tag/category icon
  href?:      string;   // internal path, e.g. "/products?brand=Apple"; defaults to "/products"
}

/** Preset aspect ratios for a hero slide, per breakpoint — a name, not a raw ratio, so the
    Builder can offer a fixed set of buttons instead of a free-text CSS value. Resolved to
    an actual `aspect-ratio` string in hero-slider.tsx. */
export type HeroDesktopAspectRatio = "wide-banner" | "standard-cinema" | "compact-strip";
export type HeroMobileAspectRatio  = "square" | "portrait" | "compact";

/** The hero's style, for every slide at once (Builder → Hero → Hero style, 2026-12-15):
    - "standard" — a white or light-grey block, for everyday campaigns and promotions.
    - "neon"     — a neon block, for bold launches and sales.
    Unset ⇒ "standard". The text, button and layout are the same in both. */
export type HeroVariant = "standard" | "neon";

/** A slide's background in each style. Named choices only, no free colour. Every slide
    keeps both, so switching the style and back never loses one. */
export type HeroStandardBg = "white" | "light";
export type HeroNeonBg     = "signal" | "volt" | "soft";

/** One row in the Builder's "Slides" editor (`hero` section only). Empty list ⇒ today's
    3 built-in photos. A slide needs a desktop image: one without is filtered out before
    it ever reaches the API (see SectionContentEditor's own row filter, and the Zod
    schema's independent one).

    Desktop and mobile are genuinely different images (art direction via <picture>/<source>,
    not just a CSS crop of one file) — a wide banner shot rarely reads well cropped down to
    a phone-width square. `mobile_image_url` is optional and falls back to the desktop image
    so an admin can start with one photo and add a mobile-specific one later, not be forced
    to supply two immediately. */
/** How one hero slide is shown (added 2026-12-13):
    - "split" — the slide's text and button on a coloured block, with its image in a frame
      beside them. Uses the mobile image (else the desktop one) at every screen size,
      shaped by `mobile_aspect_ratio`.
    - "full"  — the image alone, filling the hero like a banner: desktop image on wide
      screens, mobile image on phones, each in its own aspect ratio. Any words belong in
      the image itself.
    Unset ⇒ "split". Slides saved before the choice existed carry no `layout`, so they
    show split. */
export type HeroSlideLayout = "split" | "full";

/** How the home page's category grid is laid out — see PageSection.tile_layout. */
export type TileLayout = "featured" | "uniform";

/** Background of the ordinary category tiles — see PageSection.tile_background. */
export type TileBackground = "white" | "light";

export interface HeroSlideOverride {
  layout?:               HeroSlideLayout;               // unset ⇒ "split"
  desktop_image_url:     string;                      // required — also mobile's fallback
  mobile_image_url?:     string;                       // unset ⇒ uses desktop_image_url
  desktop_aspect_ratio?: HeroDesktopAspectRatio;        // unset ⇒ "wide-banner" (21/9)
  mobile_aspect_ratio?:  HeroMobileAspectRatio;         // unset ⇒ "square" (1/1)
  href?:                 string;   // internal path; unset ⇒ slide renders as a plain, non-link image

  // "split" slides only. Each text falls back on its own, per language, to the site's copy
  // in messages/*.json ("hero"). Length limits: HERO_TEXT_LIMITS in lib/hero.ts.
  eyebrow_ar?:     string;   eyebrow_en?:     string;   // the short line above the heading
  heading_ar?:     string;   heading_en?:     string;
  description_ar?: string;   description_en?: string;
  cta_label_ar?:   string;   cta_label_en?:   string;
  cta_href?:       string;                               // internal path; unset ⇒ href ⇒ "/products"
  standard_bg?:    HeroStandardBg;                       // "standard" style; unset ⇒ "light"
  neon_bg?:        HeroNeonBg;                           // "neon" style; unset ⇒ "signal"
}

export interface PageSection {
  id:          string;
  /** Set on the optional sections added in the Builder (lib/promo.ts), whose `id` is only
      a unique key. Unset on the built-in sections: there the id is the kind. */
  type?:       PromoKind;
  label:       string;
  visible:     boolean;
  order:       number;
  product_ids?: string[];   // IDs of products pinned to this section (PIM → CMS bridge)
  image_url?:  string;      // Side/lifestyle image for sections that show one (featured, brands)
  /** `featured` and `brands` sections: the side image on phones, where it sits above the
      chips and products. false ⇒ hidden there; it always shows beside them from md up.
      Unset ⇒ shown. */
  show_image_mobile?: boolean;
  brands?:      BrandOverride[];         // `brands` section: overrides the built-in logo row
  /** Brand-logo size, for the whole row: `brands`, and `featured` while its chips_style
      is "brands". Unset ⇒ DEFAULT_BRAND_LOGO_SIZE. */
  logo_size?:   BrandLogoSize;
  tile_shape?:  TileShape;               // `categories` section: only read when `tiles` below is non-empty
  tiles?:       CategoryTileOverride[];  // `categories` section: overrides the built-in icon tiles
  /** LEGACY `categories` fields, not read since 2026-12 (the icon-badge colour and the
      sub-label's colour/size). The Builder drops them on the next save. */
  tile_accent_color?: string;
  tile_text_color?: string;
  tile_text_size?:  "sm" | "md" | "lg";
  /** `categories` section: background of the featured tile. Unset ⇒ "graphite". */
  featured_surface?: SectionSurface;
  /** `categories` section: "uniform" — every category the same square, whatever its tile
      says (the default since 2026-12-15, owner decision); "featured" — each tile's own
      frame and background, one big card standing out. Unset ⇒ "uniform". */
  tile_layout?: TileLayout;
  /** `categories` section: background of the ordinary tiles. "white" — white with a thin
      border, so a photo on a white background shows no box; "light" — light grey, for
      cut-out photos. Unset ⇒ "white". */
  tile_background?: TileBackground;
  /** `categories` section: the "All categories" tile at the end of the grid.
      Unset ⇒ shown. */
  show_all_tile?: boolean;
  /** `categories` section: show a sub line under every tile's name, or under none.
      On, a tile without its own sub line shows "Shop now". Unset ⇒ off. */
  tile_sub_labels?: boolean;
  /** `newsletter` section: the card's background. Unset ⇒ "graphite". */
  surface?: SectionSurface;
  chips?:       FeaturedChipOverride[];  // `featured` section: overrides the automatic filter chips
  /** `featured` section: what the row above the products shows — category icons, names
      only, the Top Brands logos, or nothing (lib/brand-logos.ts). Unset ⇒ "icons". */
  chips_style?: ChipsStyle;
  /** `featured` section: the filter chips on phones, separate from `show_image_mobile`.
      false ⇒ hidden there; they always show from md up. Unset ⇒ shown. */
  show_chips_mobile?: boolean;
  slides?:      HeroSlideOverride[];     // `hero` section: overrides the built-in 3 photos
  hero_variant?: HeroVariant;            // `hero` section: unset ⇒ "standard"
  cards?:       PromoContent[];          // type "cards": up to two, side by side
  banner?:      PromoContent;            // type "banner"
  stories?:     CustomerStory[];         // type "videos"
  title_ar?:    string;                  // type "videos": the heading above the row;
  title_en?:    string;                  //   both unset ⇒ messages/*.json home.storiesTitle
}

export interface StoreConfig {
  theme:    ThemeConfig;
  layout:   PageSection[];
  delivery: DeliveryConfig;
  /** Default warranty in months for products without their own (migration 0011).
      null ⇒ no default; undefined ⇒ the column doesn't exist yet, so the Builder
      can't save one. */
  warrantyMonths?: number | null;
}

export const DEFAULT_CONFIG: StoreConfig = {
  theme: {
    // Not read by the storefront (see buildThemeCSS); kept inside the brand palette so
    // nothing in the config contradicts it.
    primary:   "#121416",
    secondary: "#2D3038",
    accent:    "#C1F11D",
    surface:   "#FFFFFF",
    radius:    "0.75rem",
  },
  layout: [
    { id: "hero",        label: "Hero Slider",       visible: true,  order: 0 },
    { id: "categories",  label: "Category Tiles",    visible: true,  order: 1 },
    { id: "featured",    label: "Featured Products", visible: true,  order: 2, image_url: "https://images.unsplash.com/photo-1760520338238-4137dd2dc28f?w=800&q=80&fit=crop" },
    { id: "bestsellers", label: "Bestsellers",       visible: true,  order: 3 },
    { id: "brands",      label: "Top Brands",        visible: true,  order: 4, image_url: "https://images.unsplash.com/photo-1776919017122-8140e279c889?w=800&q=80&fit=crop" },
    { id: "newsletter",  label: "Newsletter",        visible: true,  order: 5 },
    { id: "trust",       label: "Trust Banner",      visible: true,  order: 6 },
  ],
  delivery: DEFAULT_DELIVERY,
};

export async function getStoreConfig(): Promise<StoreConfig> {
  "use cache";
  cacheLife("minutes");
  cacheTag("store-config");

  try {
    // select=* rather than a column list so a not-yet-migrated `delivery` column
    // can't 400 the whole request and take the storefront's theme/layout with it.
    const res = await fetch(
      `${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/store_configuration?id=eq.1&select=*`,
      {
        headers: {
          apikey:        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
          Authorization: `Bearer ${process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!}`,
        },
      }
    );

    if (!res.ok) return DEFAULT_CONFIG;
    const rows: { theme?: ThemeConfig; layout?: PageSection[]; delivery?: DeliveryConfig | null; warranty_months?: number | null }[] = await res.json();
    if (!rows?.[0]) return DEFAULT_CONFIG;

    return {
      theme:    rows[0].theme    ?? DEFAULT_CONFIG.theme,
      layout:   rows[0].layout   ?? DEFAULT_CONFIG.layout,
      delivery: normaliseDelivery(rows[0].delivery),
      // `in`, not ??: a missing column (0011 not applied) stays undefined.
      warrantyMonths: "warranty_months" in rows[0] ? rows[0].warranty_months ?? null : undefined,
    };
  } catch {
    return DEFAULT_CONFIG;
  }
}

/**
 * Converts theme config → `--brand-*` CSS custom properties, injected into <head> by
 * the locale layout.
 *
 * These used to ALSO override the design-system tokens (`--color-mint`,
 * `--color-ceramic`, `--color-ring`) with the Builder's colour pickers. That stopped
 * with the 2026-12 redesign: the palette is fixed in app/globals.css so
 * the 60-30-10 rules can't be undone from the dashboard — a Builder primary colour
 * landing on every button and link is exactly what those rules forbid. The Builder's
 * colour pickers are locked accordingly (components/admin/theme-editor.tsx).
 * The `--brand-*` vars are still emitted; nothing in the storefront reads them today.
 */
export function buildThemeCSS(theme: ThemeConfig): string {
  // Only a known key reaches the CSS: the value comes from the DB, and the map lookup
  // keeps anything else (a hand-edited row, say) out of the <style> tag.
  const [cartBg, cartFg, cartHoverBg, cartHoverFg, cartActiveBg, cartActiveFg] =
    CART_BUTTON_VARS[cartButtonStyle(theme.cart_button)];
  return `
    :root {
      --brand-primary:   ${theme.primary};
      --brand-secondary: ${theme.secondary};
      --brand-accent:    ${theme.accent};
      --brand-surface:   ${theme.surface};
      --brand-radius:    ${theme.radius};
      --cart-btn-bg:       ${cartBg};
      --cart-btn-fg:       ${cartFg};
      --cart-btn-hover-bg: ${cartHoverBg};
      --cart-btn-hover-fg: ${cartHoverFg};
      --cart-btn-active-bg: ${cartActiveBg};
      --cart-btn-active-fg: ${cartActiveFg};
    }
  `.trim();
}
