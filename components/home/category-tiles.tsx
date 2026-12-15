import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { type LucideIcon } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { getCarouselCategories } from "@/lib/queries/categories";
import { resolveIcon } from "@/lib/category-presentation";
import { isRenderableImage } from "@/lib/images";
import { cn } from "@/lib/utils";
import { nearestSurface, type CategoryTileOverride, type SectionSurface, type TileBackground, type TileFrame, type TileLayout } from "@/lib/store-config";

interface CategoryTilesProps {
  locale: string;
  /** Builder override (Storefront Builder → Category tiles). Empty/absent ⇒ the
      categories flagged `in_carousel` at /dashboard/categories, in that order. */
  tiles?: CategoryTileOverride[];
  /** Builder → Category tiles → Featured background. Unset ⇒ "graphite". */
  featuredSurface?: SectionSurface;
  /** Builder → Category tiles → Sub lines: every tile shows one, or none does. */
  showSubLabels?: boolean;
  /** Builder → Category tiles → Layout. "uniform" (default): every tile an equal square. */
  layout?: TileLayout;
  /** Builder → Category tiles → Tile background: every tile without a colour of its own. */
  background?: TileBackground;
  /** Builder → Category tiles → the "All categories" tile. Default shown. */
  showAllTile?: boolean;
}

type TileSurface = SectionSurface | TileBackground;

interface Tile {
  slug:      string;
  label:     string;
  sublabel?: string;
  image?:    string;
  Icon:      LucideIcon;
  frame:     TileFrame;
  surface:   TileSurface;
}

/** Enough for one featured card + five tiles + "All categories" to fill the lg 5×2
    grid, with room for wider layouts once tiles use the rectangle frame. */
const MAX_TILES = 10;

/**
 * Colours per tile background. Fixed sets — the Builder offers these names, never a free
 * colour. Hover moves one step along the same scale (no filters, so a photo is never
 * tinted). On white only the border moves: a grey fill would draw a white box around any
 * photo that has a white background. #C9CCD2 (border-strong) for the sub line on
 * Graphite: 11.5 : 1.
 */
const SURFACE: Record<TileSurface, { tile: string; groupHover: string; sub: string; badge: string }> = {
  white: {
    tile:       "border border-border-subtle bg-bg-primary text-text-primary hover:border-border-strong",
    groupHover: "group-hover:border-border-strong",
    sub:        "text-text-muted",
    badge:      "bg-brand-graphite text-text-inverse",
  },
  graphite: {
    tile:       "bg-brand-graphite text-text-inverse hover:bg-brand-steel",
    groupHover: "group-hover:bg-brand-steel",
    sub:        "text-border-strong",
    // Neon text on Steel (10 : 1), not a neon fill: this tile can share the screen with a
    // Signal Neon hero, and only one static neon surface is allowed there.
    badge:      "bg-brand-steel text-on-badge",
  },
  light: {
    tile:       "bg-bg-card text-text-primary hover:bg-bg-card-alt",
    groupHover: "group-hover:bg-bg-card-alt",
    sub:        "text-text-muted",
    badge:      "bg-brand-graphite text-text-inverse",
  },
  lime: {
    tile:       "bg-accent-lime text-text-on-lime hover:bg-accent-lime-hover",
    groupHover: "group-hover:bg-accent-lime-hover",
    sub:        "text-text-on-lime/75",
    badge:      "bg-brand-graphite text-text-inverse",
  },
};

/** Columns for the "uniform" layout, by number of cells, so equal squares fill whole
    rows where they can: 4 cells sit 4 across from sm up, 6 sit 6 across on lg.
    Literal class strings, so Tailwind sees each one. */
function uniformCols(cells: number) {
  if (cells <= 3) return "grid-cols-3";
  if (cells === 4) return "grid-cols-2 sm:grid-cols-4";
  if (cells === 6) return "grid-cols-2 sm:grid-cols-3 lg:grid-cols-6";
  if (cells === 8) return "grid-cols-2 sm:grid-cols-4";
  return "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5";
}

/** In the "uniform" layout the last tile widens where it would leave a gap beside it: an
    odd number of tiles on a phone's two columns, and five tiles on a tablet's three. */
function uniformCell(cells: number) {
  return cn(
    "aspect-square",
    cells > 3 && "max-sm:last:odd:col-span-2 max-sm:last:odd:aspect-[2/1]",
    cells === 5 && "sm:max-lg:last:col-span-2 sm:max-lg:last:aspect-auto",
  );
}

/** Where a frame sits in the grid. `grid-flow-dense` on the list back-fills the gaps
    a wide tile leaves, so mixed frames still pack into full rows where they can. */
const FRAME_CELL: Record<TileFrame, string> = {
  featured: "col-span-2 sm:col-span-3 lg:col-span-2 lg:row-span-2",
  // A rectangle shares its row with square tiles, so on sm+ it takes their height
  // (2:1 of its own width is 2 cells + a gap — a few px taller). Alone on a 2-column
  // phone row there is nothing to match, so it keeps 2:1 there.
  rect:     "col-span-2 aspect-[2/1] sm:aspect-auto sm:min-h-40",
  square:   "aspect-square",
  circle:   "aspect-square",
};

/**
 * Category grid on the home page (2026-12; frames and fixed backgrounds 2026-12-14; equal
 * white tiles by default 2026-12-15).
 *
 * Layout "uniform", the default: every category is the same square, white with a thin
 * border (or light grey: Builder → Category tiles → Tile background), and the column count
 * follows the number of tiles. Nothing is featured. Each tile's saved frame and background
 * stay in the config, so switching layouts loses nothing.
 *
 * Layout "featured", when the owner picks it:
 *
 *   lg (5 cols), default frames      sm (3 cols)          base (2 cols)
 *   ┌───────────┬─────┬─────┬─────┐ ┌─────────────────┐  ┌───────────┐
 *   │           │  2  │  3  │  4  │ │        1        │  │     1     │
 *   │     1     ├─────┼─────┼─────┤ ├─────┬─────┬─────┤  ├─────┬─────┤
 *   │           │  5  │  6  │ all │ │  2  │  3  │  4  │  │  2  │  3  │
 *   └───────────┴─────┴─────┴─────┘ │  5  │  6  │ all │  │ ... │ all │
 *
 * There each Builder tile picks its frame — square, rectangle (two cells wide), circle, or
 * featured (the big card with a badge) — and its background: Graphite, light grey or
 * neon. Unset, the featured tile takes the section's featured background (Graphite by
 * default: the product stands out next to either hero style) and the rest take the tile
 * background. A tile with no frame saved keeps the old rule: first featured, rest square.
 *
 * Each category appears once. A second tile for the same category is dropped: that is
 * how three "Car Accessories" tiles reached the home page in 2026-12 — the Builder's
 * "Add tile" pre-selected the alphabetically first category, and two tiles got their
 * photos without their category ever being changed. The Builder now flags duplicates.
 *
 * Photos are shown as they are — no blend modes or filters. A cut-out product on a
 * transparent background suits every tile; a photo on white suits white tiles and shows as
 * a white box on the others.
 *
 * The "All categories" tile shows small photos of the first categories. It had the
 * brand's dot-matrix X until 2026-12-15 (owner: it read as a cross). It can be hidden.
 *
 * Builder settings this grid does not read: the old section-wide tile shape, icon
 * colour and sub-label colour/size, and a tile's icon `accent_color`.
 */
export async function CategoryTiles({
  locale, tiles, featuredSurface, showSubLabels = false, layout = "uniform", background = "white", showAllTile = true,
}: CategoryTilesProps) {
  const [t, categories] = await Promise.all([
    getTranslations({ locale, namespace: "home" }),
    getCarouselCategories(locale),
  ]);

  const uniform = layout === "uniform";
  const featuredBg = featuredSurface ?? "graphite";
  const surfaceFor = (frame: TileFrame, saved?: SectionSurface, legacyHex?: string): TileSurface =>
    saved ?? nearestSurface(legacyHex) ?? (frame === "featured" ? featuredBg : background);

  // A Builder tile whose category_slug no longer resolves (hidden or renamed since)
  // is dropped rather than rendered as a dead link; so is a repeat of a category.
  const bySlug = new Map(categories.map((c) => [c.slug, c]));
  const seen = new Set<string>();
  const overrideTiles: Tile[] = (tiles ?? []).flatMap((tile, i) => {
    const category = bySlug.get(tile.category_slug);
    if (!category || seen.has(category.slug)) return [];
    seen.add(category.slug);
    const frame: TileFrame = uniform ? "square" : tile.frame ?? (i === 0 ? "featured" : "square");
    return [{
      slug:     category.slug,
      label:    tile.label?.trim() || category.name,
      sublabel: tile.sublabel?.trim() || undefined,
      image:    isRenderableImage(tile.image_url) ? tile.image_url : undefined,
      Icon:     resolveIcon(category.icon),
      frame,
      surface:  uniform ? background : surfaceFor(frame, tile.surface, tile.bg_color),
    }];
  });

  const items: Tile[] = (
    overrideTiles.length > 0
      ? overrideTiles
      : categories.map((c, i): Tile => {
          const frame: TileFrame = !uniform && i === 0 ? "featured" : "square";
          return { slug: c.slug, label: c.name, Icon: resolveIcon(c.icon), frame, surface: surfaceFor(frame) };
        })
  ).slice(0, MAX_TILES);

  if (items.length === 0) return null;

  const loc = locale as "en" | "ar";
  const cells = items.length + (showAllTile ? 1 : 0);
  // Sub lines are all or nothing: with the toggle on, a tile without its own line says
  // "Shop now", so every tile has the same two-line rhythm.
  const subFor = (tile: Tile) => (showSubLabels ? tile.sublabel || t("tileShopNow") : undefined);

  return (
    <section className="py-16 md:py-20" aria-labelledby="categories-title">
      <div className="container-px mx-auto">
        <div className="mb-8 max-w-xl md:mb-10">
          <h2
            id="categories-title"
            className="font-heading text-3xl font-bold tracking-tight text-text-primary md:text-4xl"
          >
            {t("categoriesTitle")}
          </h2>
          <p className="mt-2 text-sm text-text-muted md:text-base">{t("categoriesSub")}</p>
        </div>

        <ul
          role="list"
          className={cn(
            "grid grid-flow-dense gap-3",
            uniform ? uniformCols(cells) : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5",
          )}
        >
          {items.map((tile) => (
            <li key={tile.slug} className={uniform ? uniformCell(cells) : FRAME_CELL[tile.frame]}>
              <TileLink tile={tile} sub={subFor(tile)} locale={loc} featuredBadge={t("featuredBadge")} />
            </li>
          ))}

          {/* ── All categories — small photos of the first ones ── */}
          {showAllTile && (
          <li className={uniform ? uniformCell(cells) : "aspect-square"}>
            <Link
              href="/categories"
              locale={loc}
              className={cn("flex h-full flex-col rounded-xl p-4 transition-colors duration-200 md:p-6", SURFACE[background].tile)}
            >
              <span className="flex min-h-0 flex-1 items-center justify-center">
                <CategoryCollage items={items} />
              </span>
              <span dir="auto" className="mt-3 line-clamp-2 font-heading text-sm font-bold leading-snug md:text-base">
                {t("allCategories")}
              </span>
              {showSubLabels && (
                <span dir="auto" className="mt-0.5 block truncate text-xs font-medium text-text-muted">
                  {t("allCategoriesSub")}
                </span>
              )}
            </Link>
          </li>
          )}
        </ul>
      </div>
    </section>
  );
}

/** Four small category photos, two by two, for the "All categories" tile. With fewer than
    four categories they repeat, so the square is always full. Decorative: the tile's own
    text names the link. White cells, so photos on white and cut-outs look alike. */
function CategoryCollage({ items }: { items: Tile[] }) {
  return (
    <span className="grid aspect-square h-full grid-cols-2 gap-1.5" aria-hidden>
      {Array.from({ length: 4 }, (_, i) => (
        <span key={i} className="relative overflow-hidden rounded-lg bg-bg-primary">
          <TileVisual tile={items[i % items.length]} iconClass="size-6" sizes="80px" />
        </span>
      ))}
    </span>
  );
}

function TileVisual({ tile, sizes, iconClass }: { tile: Tile; sizes: string; iconClass: string }) {
  return tile.image ? (
    <Image src={tile.image} alt="" fill sizes={sizes} className="object-contain" />
  ) : (
    <tile.Icon className={cn("absolute inset-0 m-auto", iconClass)} strokeWidth={1.4} aria-hidden />
  );
}

function TileLink({
  tile,
  sub,
  locale,
  featuredBadge,
}: {
  tile: Tile;
  sub?: string;
  locale: "en" | "ar";
  featuredBadge: string;
}) {
  const s = SURFACE[tile.surface];
  const href = `/category/${tile.slug}` as never;
  const subLine = (className?: string) =>
    sub && (
      <span dir="auto" className={cn("mt-0.5 block truncate text-xs font-medium", className)}>
        {sub}
      </span>
    );

  // Circle: the round frame holds the photo; the name sits under it on the page.
  if (tile.frame === "circle") {
    return (
      <Link href={href} locale={locale} className="group flex h-full flex-col items-center justify-center gap-2 text-center">
        <span
          className={cn(
            "relative aspect-square w-[76%] overflow-hidden rounded-full transition-colors duration-200",
            s.tile,
            s.groupHover, // the link is what's hovered, not the circle
          )}
        >
          <span className="absolute inset-[14%]">
            <TileVisual tile={tile} iconClass="size-10" sizes="(max-width: 640px) 35vw, (max-width: 1024px) 23vw, 14vw" />
          </span>
        </span>
        <span className="w-full px-1 text-text-primary">
          <span dir="auto" className="line-clamp-1 font-heading text-sm font-bold md:text-base">{tile.label}</span>
          {subLine("text-text-muted")}
        </span>
      </Link>
    );
  }

  if (tile.frame === "featured") {
    return (
      <Link
        href={href}
        locale={locale}
        className={cn("relative flex h-full min-h-64 flex-col rounded-xl p-6 transition-colors duration-200 md:p-8", s.tile)}
      >
        <span className={cn("w-fit rounded-full px-2.5 py-0.5 text-[11px] font-bold", s.badge)}>
          {featuredBadge}
        </span>
        <div className="relative my-4 min-h-32 flex-1">
          <TileVisual tile={tile} iconClass="size-20" sizes="(max-width: 1024px) 90vw, 40vw" />
        </div>
        <div>
          <span dir="auto" className="block font-heading text-2xl font-bold leading-tight md:text-3xl">
            {tile.label}
          </span>
          {sub && (
            <span dir="auto" className={cn("mt-1 block text-sm font-medium", s.sub)}>{sub}</span>
          )}
        </div>
      </Link>
    );
  }

  // Rectangle: name on the start side, photo on the end side.
  if (tile.frame === "rect") {
    return (
      <Link
        href={href}
        locale={locale}
        className={cn("flex h-full items-stretch gap-3 rounded-xl p-4 transition-colors duration-200 md:p-6", s.tile)}
      >
        <span className="flex w-2/5 flex-col justify-end">
          <span dir="auto" className="line-clamp-2 font-heading text-base font-bold leading-snug md:text-lg">
            {tile.label}
          </span>
          {subLine(s.sub)}
        </span>
        <span className="relative min-w-0 flex-1">
          <TileVisual tile={tile} iconClass="size-12" sizes="(max-width: 640px) 50vw, (max-width: 1024px) 35vw, 22vw" />
        </span>
      </Link>
    );
  }

  return (
    <Link
      href={href}
      locale={locale}
      className={cn("flex h-full flex-col rounded-xl p-4 transition-colors duration-200 md:p-6", s.tile)}
    >
      <div className="relative min-h-0 flex-1">
        <TileVisual tile={tile} iconClass="size-10" sizes="(max-width: 640px) 45vw, (max-width: 1024px) 30vw, 18vw" />
      </div>
      <span dir="auto" className="mt-3 line-clamp-2 font-heading text-sm font-bold leading-snug md:text-base">
        {tile.label}
      </span>
      {subLine(s.sub)}
    </Link>
  );
}
