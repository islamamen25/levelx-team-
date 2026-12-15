import { getTranslations } from "next-intl/server";
import Image from "next/image";
import { Tag, type LucideIcon } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { getBrandsForCategory, getProductsFiltered, orderByIds } from "@/lib/queries/products";
import { getCategoryFlat, getCategoryTree, type CategoryNode } from "@/lib/queries/categories";
import { BrandRow } from "@/components/home/brand-row";
import { FeaturedCarousel } from "@/components/home/featured-carousel";
import { brandTiles, DEFAULT_BRAND_LOGO_SIZE, type BrandLogoSize, type ChipsStyle } from "@/lib/brand-logos";
import { resolveIcon } from "@/lib/category-presentation";
import { isRenderableImage } from "@/lib/images";
import { cn } from "@/lib/utils";
import type { BrandOverride, FeaturedChipOverride } from "@/lib/store-config";

interface FeaturedProps {
  locale: string;
  /** Left lifestyle photo — Builder-editable. Falls back below when unset or when the
      host isn't in lib/images.ts's allowlist (cowork writes straight to the DB and
      skips the Builder's own validation, so this guard is load-bearing, not decorative). */
  imageUrl?: string;
  /** Builder → Side image → Show on phones: above the chips and products. Default shown. */
  showImageMobile?: boolean;
  /** Builder "Pick Products" pins — non-empty ⇒ show exactly these, in this order,
      instead of the automatic biggest-discount sort below. */
  productIds?: string[];
  /** Builder override for the filter-chip row above the carousel — photo instead of a
      Lucide icon, optional label. Empty/absent ⇒ the automatic category chips below. */
  chips?: FeaturedChipOverride[];
  /** Builder → Filter chips → Show on phones, on its own: the image has its own switch.
      Default shown. */
  showChipsMobile?: boolean;
  /** Builder → Row above the products: icons, names only, brand logos, or hidden. */
  chipsStyle?: ChipsStyle;
  /** The Top Brands section's list and this row's logo size, for "brands". */
  brands?: BrandOverride[];
  logoSize?: BrandLogoSize;
}

const DEFAULT_FEATURED_IMAGE = "https://images.unsplash.com/photo-1760520338238-4137dd2dc28f?w=800&q=80&fit=crop";

type Chip = { key: string; href: string; label?: string; imageUrl?: string; Icon: LucideIcon };

/**
 * These chips were hardcoded to a taxonomy that does not exist in this store:
 * `category=laptops|tablets|mobile|gaming` and `brand=Apple|Samsung`, while the real
 * tree is `*-accessories` and the only brand on file is LevelX. Every chip returned
 * "no products match" — and the first one pointed at /deals, which 404'd.
 *
 * They are built from real categories now, so a chip can only ever link somewhere that
 * exists. The leading "all products" chip replaces the dead /deals link. Each carries the
 * icon chosen for that category in the dashboard; they used to be dealt out by position,
 * which put a gamepad on laptops.
 */
async function categoryChips(locale: string): Promise<Chip[]> {
  const [categories, tree] = await Promise.all([getCategoryFlat(locale), getCategoryTree(locale)]);
  const icons = new Map<string, string | null | undefined>();
  const collect = (nodes: CategoryNode[]) =>
    nodes.forEach((n) => { icons.set(n.id, n.icon); collect(n.children); });
  collect(tree);

  return [
    { key: "all", href: "/products", label: locale === "ar" ? "الكل" : "All", Icon: Tag },
    ...categories.slice(0, 5).map((c) => ({
      key:   c.slug,
      href:  `/products?category=${encodeURIComponent(c.slug)}`,
      label: c.name,
      Icon:  resolveIcon(icons.get(c.id)),
    })),
  ];
}

export async function Featured({
  locale, imageUrl, showImageMobile = true, productIds, chips: chipsOverride, showChipsMobile = true,
  chipsStyle = "icons", brands, logoSize = DEFAULT_BRAND_LOGO_SIZE,
}: FeaturedProps) {
  const t    = await getTranslations({ locale, namespace: "featured" });

  const logos = chipsStyle === "brands" ? brandTiles(brands, await getBrandsForCategory()) : [];

  // A Builder chip list overrides the automatic category row. Each chip shows its own
  // photo when set (validated the same way as every other admin image in this app —
  // see lib/images.ts) and falls back to the generic Tag icon otherwise; the label
  // below it is optional here, unlike the automatic chips which always have one.
  const allChips: Chip[] =
    chipsStyle === "brands" || chipsStyle === "hidden"
      ? []
      : chipsOverride && chipsOverride.length > 0
      ? chipsOverride.map((c, i) => ({
          key:      String(i),
          href:     c.href?.startsWith("/") ? c.href : "/products",
          label:    c.label?.trim() || undefined,
          imageUrl: c.image_url,
          Icon:     Tag,
        }))
      : await categoryChips(locale);
  const namesOnly = chipsStyle === "names";
  // A chip without a label has nothing left to show once its picture is off.
  const chips = namesOnly ? allChips.filter((c) => c.label) : allChips;

  const pinned = (productIds?.length ?? 0) > 0;

  // Pinned: the admin's exact pick, in their order — no re-sort. Automatic: top 8 by
  // whatever the store has, then sorted below by biggest discount.
  const results = pinned
    ? orderByIds(await getProductsFiltered({ locale, ids: productIds }), productIds!)
    : await getProductsFiltered({ locale, pageSize: 8 });

  const deals = pinned
    ? results
    : results
        .map((r) => {
          const cheapest = r.variants.reduce<typeof r.variants[0] | undefined>((best, v) => {
            const p = v.sale_price ?? v.price;
            if (!best) return v;
            return p < (best.sale_price ?? best.price) ? v : best;
          }, undefined);
          const savings = cheapest?.sale_price != null
            ? cheapest.price - cheapest.sale_price
            : 0;
          return { ...r, savings };
        })
        .sort((a, b) => b.savings - a.savings)
        .slice(0, 6);

  const heroImage = isRenderableImage(imageUrl) ? imageUrl! : DEFAULT_FEATURED_IMAGE;

  return (
    <section className="bg-white py-14 md:py-18" aria-labelledby="featured-title">
      <div className="container-px mx-auto">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(260px,1fr)_2fr] lg:grid-cols-[minmax(300px,1fr)_2.5fr]">

          {/* Lifestyle image: beside the products from md up; on phones above them, at the
              same height as Top Brands' image, or hidden. */}
          <div className={cn("relative min-h-[200px] overflow-hidden rounded-2xl md:block md:min-h-[420px]", !showImageMobile && "hidden")}>
            {/* No gradient/scrim here — it used to protect a caption+badges that were
                removed per earlier feedback, and kept purely darkened the admin's own
                uploaded photo with no legibility job left to do. Image only, as asked. */}
            <Image
              src={heroImage}
              alt=""
              fill
              sizes="(max-width: 767px) 100vw, (max-width: 1024px) 300px, 380px"
              className="object-cover"
            />
          </div>

          {/* Right column — min-w-0 overrides the grid item's default min-width:auto.
              Without it this column refuses to shrink below the product row's full
              content width (the row inside is `width: max-content` on purpose, so it
              never wraps) and the grid track — and the whole page — grows to fit it
              instead of the row scrolling within its own box. Same fix needed in
              top-brands-carousel.tsx's right column for the same reason. */}
          <div className="flex min-w-0 flex-col gap-4">
            {/* Brand logos, or filter chips, or neither */}
            {logos.length > 0 && (
              <div className={cn("md:block", !showChipsMobile && "hidden")}>
                <BrandRow brands={logos} size={logoSize} locale={locale} />
              </div>
            )}
            {chips.length > 0 && (
              <div className={cn("overflow-x-auto [scrollbar-width:none] md:block [&::-webkit-scrollbar]:hidden", !showChipsMobile && "hidden")}>
                <div className="flex gap-2" style={{ width: "max-content" }}>
                  {chips.map((chip, i) => {
                    const Icon = chip.Icon;
                    const hasPhoto = isRenderableImage(chip.imageUrl);
                    return (
                      <Link
                        key={chip.key}
                        href={chip.href as never}
                        locale={locale as "en" | "ar"}
                        className={[
                          "flex flex-col items-center justify-center gap-1.5 rounded-xl border px-4 text-center transition-all duration-200 hover:border-[var(--color-action)] hover:shadow-sm",
                          namesOnly ? "py-2.5" : "min-w-20 py-3",
                          i === 0
                            ? "border-[var(--color-action)] bg-[var(--color-action-soft)]"
                            : "border-[var(--color-iron)] bg-white",
                        ].join(" ")}
                      >
                        {namesOnly ? null : hasPhoto ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={chip.imageUrl} alt="" className="h-9 w-9 rounded-lg object-cover" />
                        ) : (
                          <Icon className="h-5 w-5 text-ceramic" strokeWidth={1.75} aria-hidden />
                        )}
                        {chip.label && (
                          <span dir="auto" className={cn("whitespace-nowrap font-semibold text-ceramic", namesOnly ? "text-[13px]" : "text-[11px]")}>
                            {chip.label}
                          </span>
                        )}
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}

            <FeaturedCarousel deals={deals} locale={locale} title={t("title")} />
          </div>
        </div>
      </div>
    </section>
  );
}
