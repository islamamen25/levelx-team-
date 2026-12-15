import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { isRenderableImage } from "@/lib/images";
import { hasPromoContent, pickText, MAX_PROMO_CARDS, type PromoContent } from "@/lib/promo";
import { sectionSurface, type SectionSurface } from "@/lib/surfaces";

/**
 * Two of the home page's optional sections, added in the Storefront Builder:
 * · PromoCards: two cards side by side, stacked on phones.
 * · PromoBanner: one wide block, text on the start side and the image on the end side.
 *   On phones the image is on top and the text under it.
 * A section, or a card, with nothing in it renders nothing.
 */

/* Backgrounds are the named ones only. Graphite's button may be neon (brand rule 3 in
   app/globals.css); on light grey and neon it is Graphite. */
const SURFACE: Record<SectionSurface, { block: string; sub: string; button: string }> = {
  light: {
    block:  "bg-bg-card text-text-primary",
    sub:    "text-text-secondary",
    button: "bg-action text-text-inverse hover:bg-action-hover focus-visible:outline-text-primary",
  },
  graphite: {
    block:  "bg-brand-graphite text-text-inverse",
    sub:    "text-text-inverse",
    button: "bg-accent-lime text-text-on-lime hover:bg-accent-lime-hover focus-visible:outline-text-inverse",
  },
  lime: {
    block:  "bg-accent-lime text-text-on-lime",
    sub:    "text-text-on-lime",
    button: "bg-action text-text-inverse hover:bg-action-hover focus-visible:outline-text-primary",
  },
};

function surfaceOf(content: PromoContent) {
  return SURFACE[sectionSurface(content.surface) ?? "light"];
}

/** The image in its space: whole, with the block's colour around it, or filling it. */
function PromoImage({ content, sizes, className }: { content: PromoContent; sizes: string; className: string }) {
  if (!isRenderableImage(content.image_url)) return null;
  return (
    <div className={cn("relative w-full", className)}>
      <Image
        src={content.image_url!}
        alt=""
        fill
        sizes={sizes}
        className={content.image_fit === "cover" ? "object-cover" : "object-contain p-6 md:p-8"}
      />
    </div>
  );
}

/** Heading, description and button. The button's link is stretched over the whole block
    (`after:inset-0`; the block is `relative`), so the image is clickable too. */
async function PromoCopy({ content, locale, large = false }: {
  content: PromoContent; locale: string; large?: boolean;
}) {
  const t = await getTranslations({ locale, namespace: "home" });
  const s = surfaceOf(content);
  const heading     = pickText(content.heading_ar, content.heading_en, locale);
  const description = pickText(content.description_ar, content.description_en, locale);
  const href        = content.href?.startsWith("/") ? content.href : undefined;

  return (
    <div className="flex min-w-0 flex-1 flex-col items-start justify-end break-words p-6 md:p-9">
      {/* dir="auto": the text may be the other language's, when this one was left empty. */}
      {heading && (
        <h2
          dir="auto"
          className={cn(
            "text-balance font-heading font-bold leading-tight",
            large ? "text-3xl md:text-4xl" : "text-2xl md:text-3xl",
          )}
        >
          {heading}
        </h2>
      )}
      {description && (
        <p dir="auto" className={cn("mt-2 max-w-md text-pretty text-base leading-relaxed", large && "md:text-lg", s.sub)}>
          {description}
        </p>
      )}
      {href && (
        <Link
          href={href as never}
          locale={locale as "en" | "ar"}
          className={cn(
            "mt-5 inline-flex max-w-full items-center rounded-full px-6 py-3 text-center text-sm font-bold transition-colors duration-200 after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-offset-2",
            s.button,
          )}
        >
          {pickText(content.cta_label_ar, content.cta_label_en, locale) ?? t("tileShopNow")}
        </Link>
      )}
    </div>
  );
}

export function PromoCards({ locale, cards }: { locale: string; cards?: PromoContent[] }) {
  // A card left empty leaves no hole: the other one takes the full width.
  const shown = (cards ?? []).filter(hasPromoContent).slice(0, MAX_PROMO_CARDS);
  if (shown.length === 0) return null;
  const two = shown.length > 1;

  return (
    <section className="bg-bg-primary py-5 md:py-7">
      <div className={cn("container-px mx-auto grid gap-4", two && "md:grid-cols-2")}>
        {shown.map((card, i) => (
          <article
            key={i}
            className={cn("relative flex min-w-0 flex-col overflow-hidden rounded-[24px]", surfaceOf(card).block)}
          >
            <PromoImage
              content={card}
              sizes={two ? "(max-width: 767px) 100vw, 620px" : "(max-width: 1279px) 100vw, 1216px"}
              className="h-60 md:h-80"
            />
            <PromoCopy content={card} locale={locale} />
          </article>
        ))}
      </div>
    </section>
  );
}

export function PromoBanner({ locale, banner }: { locale: string; banner?: PromoContent }) {
  if (!hasPromoContent(banner)) return null;
  const hasImage = isRenderableImage(banner.image_url);

  return (
    <section className="bg-bg-primary py-5 md:py-7">
      <div className="container-px mx-auto">
        <article
          className={cn(
            "relative flex flex-col overflow-hidden rounded-[24px]",
            hasImage && "md:grid md:min-h-[440px] md:grid-cols-2",
            surfaceOf(banner).block,
          )}
        >
          <PromoCopy content={banner} locale={locale} large />
          {/* After the text in the page, so on computers it takes the end side;
              `order-first` puts it above the text on phones. */}
          <PromoImage
            content={banner}
            sizes="(max-width: 767px) 100vw, 620px"
            className="order-first h-72 md:order-none md:h-auto"
          />
        </article>
      </div>
    </section>
  );
}
