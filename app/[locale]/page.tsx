import React from "react";
import { getTranslations } from "next-intl/server";
import { HeroSlider }     from "@/components/home/hero-slider";
import { CategoryTiles }  from "@/components/home/category-tiles";
import { Featured }       from "@/components/home/featured";
import { Bestsellers }    from "@/components/home/bestsellers";
import { TopBrands }      from "@/components/home/top-brands";
import { Newsletter }     from "@/components/home/newsletter";
import { TrustBanner }    from "@/components/home/trust-banner";
import { PromoBanner, PromoCards } from "@/components/home/promo";
import { CustomerStories } from "@/components/home/customer-stories";
import { getStoreConfig, sectionSurface, type PageSection } from "@/lib/store-config";

type Props = {
  params: Promise<{ locale: string }>;
};

const SECTION_REGISTRY: Record<
  string,
  ({ locale, section, layout }: { locale: string; section: PageSection; layout: PageSection[] }) => React.ReactElement
> = {
  // The hero carries the page <h1> (see the sr-only fallback below).
  hero:        ({ locale, section }) => (
    <HeroSlider locale={locale} slides={section.slides} variant={section.hero_variant} asH1 />
  ),
  categories:  ({ locale, section }) => (
    // The old shape / accent / text-colour settings are not read — see category-tiles.tsx.
    <CategoryTiles
      locale={locale}
      tiles={section.tiles}
      featuredSurface={sectionSurface(section.featured_surface)}
      showSubLabels={section.tile_sub_labels === true}
      layout={section.tile_layout === "featured" ? "featured" : "uniform"}
      background={section.tile_background === "light" ? "light" : "white"}
      showAllTile={section.show_all_tile !== false}
    />
  ),
  featured:    ({ locale, section, layout }) => (
    <Featured
      locale={locale}
      imageUrl={section.image_url}
      showImageMobile={section.show_image_mobile !== false}
      productIds={section.product_ids}
      chips={section.chips}
      showChipsMobile={section.show_chips_mobile !== false}
      chipsStyle={section.chips_style}
      // "Brand logos" reuses the Top Brands list, so the owner keeps one list of logos.
      // It works while that section is hidden too.
      brands={layout.find((s) => s.id === "brands")?.brands}
      logoSize={section.logo_size}
    />
  ),
  bestsellers: ({ locale, section }) => (
    <Bestsellers locale={locale} productIds={section.product_ids} />
  ),
  brands:      ({ locale, section }) => (
    <TopBrands
      locale={locale}
      imageUrl={section.image_url}
      showImageMobile={section.show_image_mobile !== false}
      brands={section.brands}
      logoSize={section.logo_size}
      productIds={section.product_ids}
    />
  ),
  newsletter:  ({ locale, section }) => (
    <Newsletter locale={locale} surface={sectionSurface(section.surface)} />
  ),
  trust:       ({ locale }) => <TrustBanner locale={locale} />,
  // Optional sections, added in the Builder and keyed by `type` (lib/promo.ts). Each can
  // appear more than once, and renders nothing while it has no content.
  cards:       ({ locale, section }) => <PromoCards locale={locale} cards={section.cards} />,
  banner:      ({ locale, section }) => <PromoBanner locale={locale} banner={section.banner} />,
  videos:      ({ locale, section }) => (
    <CustomerStories
      locale={locale}
      sectionId={section.id}
      stories={section.stories}
      titleAr={section.title_ar}
      titleEn={section.title_en}
    />
  ),
};

export default async function HomePage({ params }: Props) {
  const { locale } = await params;
  const { layout } = await getStoreConfig();
  const tc = await getTranslations({ locale, namespace: "common" });

  const sections = [...layout]
    .sort((a, b) => a.order - b.order)
    .filter((s) => s.visible)
    .map((s) => ({ id: s.id, section: s, Component: SECTION_REGISTRY[s.type ?? s.id] }))
    .filter((s) => s.Component !== undefined);

  const heroVisible = sections.some((s) => s.id === "hero");

  return (
    <>
      {/* The hero holds the page's <h1> (visually hidden: each slide has its own <h2>).
          When an admin hides the hero in the Builder, put one here instead — headings
          starting at <h2> break the screen-reader outline and weaken the most important
          page for SEO. */}
      {!heroVisible && (
        <h1 className="sr-only">
          {tc("brand")} — {tc("tagline")}
        </h1>
      )}
      {sections.map(({ id, section, Component }) => (
        <Component key={id} locale={locale} section={section} layout={layout} />
      ))}
    </>
  );
}
