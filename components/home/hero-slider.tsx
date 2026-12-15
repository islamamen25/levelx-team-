"use client";

import { useState, useEffect, useCallback, useRef, useMemo, useId, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { isRenderableImage } from "@/lib/images";
import type {
  HeroSlideOverride, HeroSlideLayout, HeroDesktopAspectRatio, HeroMobileAspectRatio,
  HeroVariant, HeroStandardBg, HeroNeonBg,
} from "@/lib/store-config";

/* ─────────────────────────────────────────────────────────────────────────────
   HERO

   Two styles, one content structure. The owner picks the style in the dashboard
   (Storefront Builder → Hero → Hero style, `hero_variant`); it applies to every slide:

   · "standard" (the default) — a white block with a hairline border, or a light-grey one.
   · "neon" — Signal Neon, Volt or Soft lime, for a bold campaign. The hero is then the
     first screen's one neon surface (neon budget: lib/surfaces.ts).

   Text is Graphite and Steel and the button Graphite with white text in both styles, so
   changing the style changes only the background. Each slide stores a background per
   style (`standard_bg`, `neon_bg`).

   The Builder's slides (empty ⇒ DEFAULT_SLIDES below) rotate every 5 s. Each picks one
   of two layouts (`HeroSlideOverride.layout`):

   · "split" (the default) — a rounded block inset within the page margins. Start side:
     eyebrow, heading, description and button. End side: the slide's image in a
     half-width frame, straight on the block. That frame is narrow, so it uses the
     slide's MOBILE image at every breakpoint, shaped by its mobile aspect ratio. A
     cut-out product shot on a transparent background looks best.
   · "full" — the image alone, the same width and rounding: desktop image and ratio on
     wide landscape screens, mobile image and ratio otherwise (art direction via
     <picture>/<source>, sized by .hero-slide-frame in globals.css). Any words are in the
     image. Looks the same in both styles.

   A split slide's text is its own, per field and per language; a field left empty uses
   the site copy in messages/*.json under "hero". The page's <h1> is that site title,
   visually hidden and always present, and each slide's heading is an <h2>.

   Every slide is one layer: its background, copy, button and image crossfade together.
   The active layer is in normal flow and sets the hero's height; the others are stacked
   at its top, transparent and `inert`. Slides of different heights therefore change the
   hero's height as they rotate.
───────────────────────────────────────────────────────────────────────────── */

interface HeroSlide {
  layout:       HeroSlideLayout;
  desktopImage: string;
  mobileImage:  string;   // always resolved — falls back to desktopImage
  desktopRatio: HeroDesktopAspectRatio;
  mobileRatio:  HeroMobileAspectRatio;
  imageAlt?:    string;
  href?:        string;
  // Split slides. A missing text means the site copy; the button always has a target.
  eyebrow?:     string;
  heading?:     string;
  description?: string;
  ctaLabel?:    string;
  ctaHref:      string;
  standardBg:   HeroStandardBg;
  neonBg:       HeroNeonBg;
}

function builtIn(image: string, imageAlt: string, href: string): HeroSlide {
  return {
    layout: "split", desktopImage: image, mobileImage: image,
    desktopRatio: "wide-banner", mobileRatio: "square", imageAlt, href,
    ctaHref: href, standardBg: "light", neonBg: "signal",
  };
}

const DEFAULT_SLIDES: HeroSlide[] = [
  builtIn("https://images.unsplash.com/photo-1571380401583-72ca84994796?w=1200&q=80&fit=crop", "Black smartphone", "/products"),
  builtIn("https://images.unsplash.com/photo-1512296014055-b49bbcd707d2?w=1200&q=80&fit=crop", "Silver MacBook", "/products?brand=Apple&category=Laptops"),
  builtIn("https://images.unsplash.com/photo-1622297845775-5ff3fef71d13?w=1200&q=80&fit=crop", "White PlayStation 5 console and controller", "/products?category=Consoles"),
];

const AUTO_MS = 5000;

/* A split slide's background. The white block gets a hairline border, so it still reads
   as a block on the white page. */
const STANDARD_BG: Record<HeroStandardBg, string> = {
  white: "border border-border-subtle bg-bg-primary",
  light: "bg-bg-card",
};
const NEON_BG: Record<HeroNeonBg, string> = {
  signal: "bg-accent-lime",
  volt:   "bg-campaign-volt",
  soft:   "bg-campaign-soft",
};

/* Named presets → CSS aspect-ratio values. The Builder offers a fixed set of buttons
   rather than a free-text ratio an admin could get wrong. */
function desktopRatioCSS(ratio: HeroDesktopAspectRatio): string {
  switch (ratio) {
    case "standard-cinema": return "16 / 9";
    case "compact-strip":   return "3 / 1";
    case "wide-banner":     return "21 / 9";
    default:                return "21 / 9";
  }
}
function mobileRatioCSS(ratio: HeroMobileAspectRatio): string {
  switch (ratio) {
    case "portrait": return "4 / 5";
    case "compact":  return "3 / 2";
    case "square":   return "1 / 1";
    default:         return "1 / 1";
  }
}

/** Active layer in flow (it sets the height); the rest stacked at its top, faded out. */
function layerClass(active: boolean): string {
  return cn(
    "transition-opacity duration-700 ease-in-out",
    active ? "relative z-10 opacity-100" : "pointer-events-none absolute inset-x-0 top-0 z-0 opacity-0",
  );
}

/** A slide's image, wrapped in a link when the slide has a destination. Builder slides
    have no alt text, so a linked image is named by `label`. The focus ring is drawn
    inside, because the frames around it clip their overflow. */
function SlideLink({ slide, label, locale, children }: {
  slide: HeroSlide; label: string; locale: string; children: ReactNode;
}) {
  if (!slide.href) return <>{children}</>;
  return (
    <Link
      href={slide.href as never}
      locale={locale as "en" | "ar"}
      aria-label={slide.imageAlt ? undefined : label}
      className="block h-full w-full focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-text-primary"
    >
      {children}
    </Link>
  );
}

interface HeroSliderProps {
  locale: string;
  /** Builder override. Empty/absent ⇒ DEFAULT_SLIDES. Filtered by isRenderableImage()
      because a slide has nothing to fall back on if its URL is bad. */
  slides?: HeroSlideOverride[];
  /** Builder → Hero → Hero style. Anything but "neon" ⇒ "standard". */
  variant?: HeroVariant;
  /** Make the visually hidden site title the page's <h1>. The home page passes true
      whenever the hero section is visible, and drops its own hidden <h1>. */
  asH1?: boolean;
}

export function HeroSlider({ locale, slides: slidesOverride, variant, asH1 = false }: HeroSliderProps) {
  const t = useTranslations("hero");
  const isAr = locale === "ar";
  const SiteTitle = asH1 ? "h1" : "p";
  // Unique per instance, so two heroes on one page don't share an id.
  const titleId = useId();

  // Memoized so `go` below gets a stable `slides.length` dependency (React Compiler).
  const slides = useMemo<HeroSlide[]>(() => {
    const overrideSlides = (slidesOverride ?? [])
      .filter((s) => isRenderableImage(s.desktop_image_url))
      .map((s): HeroSlide => {
        const href = s.href?.trim() || undefined;
        return {
          layout:       s.layout ?? "split",
          desktopImage: s.desktop_image_url,
          mobileImage:  isRenderableImage(s.mobile_image_url) ? s.mobile_image_url! : s.desktop_image_url,
          desktopRatio: s.desktop_aspect_ratio ?? "wide-banner",
          mobileRatio:  s.mobile_aspect_ratio ?? "square",
          href,
          eyebrow:      (isAr ? s.eyebrow_ar : s.eyebrow_en)?.trim() || undefined,
          heading:      (isAr ? s.heading_ar : s.heading_en)?.trim() || undefined,
          description:  (isAr ? s.description_ar : s.description_en)?.trim() || undefined,
          ctaLabel:     (isAr ? s.cta_label_ar : s.cta_label_en)?.trim() || undefined,
          ctaHref:      s.cta_href?.trim() || href || "/products",
          standardBg:   s.standard_bg ?? "light",
          neonBg:       s.neon_bg ?? "signal",
        };
      });
    return overrideSlides.length > 0 ? overrideSlides : DEFAULT_SLIDES;
  }, [slidesOverride, isAr]);

  const [current, setCurrent] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const paused = hovered || focused;
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Derived, not stored: the slide count can shrink while the page is open.
  const safeCurrent = ((current % slides.length) + slides.length) % slides.length;

  const blockBg = (s: HeroSlide) =>
    variant === "neon" ? NEON_BG[s.neonBg] ?? NEON_BG.signal : STANDARD_BG[s.standardBg] ?? STANDARD_BG.light;
  const slideName = (i: number) => (isAr ? `الشريحة ${i + 1}` : `Slide ${i + 1}`);

  const go = useCallback((idx: number) => {
    setCurrent((idx + slides.length) % slides.length);
  }, [slides.length]);

  useEffect(() => {
    if (paused || slides.length <= 1) return;
    timerRef.current = setTimeout(() => go(safeCurrent + 1), AUTO_MS);
    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
  }, [safeCurrent, paused, go, slides.length]);

  return (
    // Top padding clears the fixed header: 57px on mobile (no category row),
    // 104px from md up — plus breathing room.
    <section aria-labelledby={titleId} className="container-px mx-auto pt-[4.75rem] md:pt-[7.5rem]">
      <SiteTitle id={titleId} className="sr-only">{t("title")}</SiteTitle>
      <div
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        // Each split slide has its own button and link. Rotating away from the one a
        // keyboard user is on would make it inert and drop their focus, so hold still.
        onFocus={(e) => { if (e.target.matches(":focus-visible")) setFocused(true); }}
        onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false); }}
      >
        {/* Clips a taller outgoing layer while it fades over a shorter incoming one. */}
        <div className="relative overflow-hidden">
          {slides.map((s, i) => (
            <div key={i} aria-hidden={i !== safeCurrent} inert={i !== safeCurrent} className={layerClass(i === safeCurrent)}>
              {s.layout === "split" ? (
                <div className={cn("overflow-hidden rounded-[24px] p-8 text-text-primary md:p-12", blockBg(s))}>
                  <div className="grid items-center gap-10 md:grid-cols-[1.1fr_1fr] md:gap-12">
                    {/* ── Copy ── */}
                    <div className="min-w-0 max-w-xl break-words">
                      {/* Mono, uppercase and tracking are Latin devices: JetBrains Mono has no
                          Arabic, and tracking breaks Arabic joins. Arabic gets the body face. */}
                      <p className="text-sm text-text-secondary ltr:font-mono ltr:text-xs ltr:uppercase ltr:tracking-wider">
                        {s.eyebrow ?? t("tag")}
                      </p>
                      <h2 className="mt-4 text-balance font-heading text-4xl font-bold leading-tight md:text-5xl">
                        {s.heading ?? t("title")}
                      </h2>
                      <p className="mt-4 max-w-md text-pretty text-base leading-relaxed text-text-secondary md:text-lg">
                        {s.description ?? t("subtitle")}
                      </p>
                      <Link
                        href={s.ctaHref as never}
                        locale={locale as "en" | "ar"}
                        className="mt-8 inline-flex max-w-full items-center rounded-full bg-action px-8 py-3.5 text-center text-base font-bold text-text-inverse transition-colors duration-200 hover:bg-action-hover"
                      >
                        {s.ctaLabel ?? t("cta")}
                      </Link>
                    </div>

                    {/* ── Product frame ── */}
                    <div
                      className="mx-auto w-full max-w-[440px] overflow-hidden rounded-2xl"
                      style={{ aspectRatio: mobileRatioCSS(s.mobileRatio) }}
                    >
                      <SlideLink slide={s} label={s.heading ?? t("title")} locale={locale}>
                        {/* Plain <img>, not next/image: admin URLs from any host, and the
                            first slide wants eager + high priority as the page's LCP image. */}
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={s.mobileImage}
                          alt={s.imageAlt ?? ""}
                          loading={i === 0 ? "eager" : "lazy"}
                          fetchPriority={i === 0 ? "high" : "auto"}
                          decoding="async"
                          className="h-full w-full select-none object-cover"
                        />
                      </SlideLink>
                    </div>
                  </div>
                </div>
              ) : (
                <div
                  className="hero-slide-frame overflow-hidden rounded-[24px] bg-bg-card"
                  style={{
                    ["--hero-aspect-mobile" as string]:  mobileRatioCSS(s.mobileRatio),
                    ["--hero-aspect-desktop" as string]: desktopRatioCSS(s.desktopRatio),
                  }}
                >
                  <SlideLink slide={s} label={slideName(i)} locale={locale}>
                    <picture className="block h-full w-full">
                      {/* Same breakpoint as .hero-slide-frame: wide AND landscape gets the
                          desktop crop; phones, portrait tablets and narrow windows the mobile one. */}
                      <source media="(min-width: 768px) and (min-aspect-ratio: 13/10)" srcSet={s.desktopImage} />
                      <source srcSet={s.mobileImage} />
                      <img
                        src={s.mobileImage}
                        alt={s.imageAlt ?? ""}
                        loading={i === 0 ? "eager" : "lazy"}
                        fetchPriority={i === 0 ? "high" : "auto"}
                        decoding="async"
                        className="h-full w-full select-none object-cover"
                      />
                    </picture>
                  </SlideLink>
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Slide dots — under the hero, whatever the active slide's layout. */}
        {slides.length > 1 && (
          <div className="mt-5 flex items-center justify-center gap-2" role="tablist" aria-label={isAr ? "الشرائح" : "Slides"}>
            {slides.map((_, i) => (
              <button
                key={i}
                type="button"
                role="tab"
                aria-selected={i === safeCurrent}
                aria-label={slideName(i)}
                onClick={() => go(i)}
                className={cn(
                  "h-2 rounded-full transition-all duration-300",
                  i === safeCurrent ? "w-6 bg-text-primary" : "w-2 bg-text-primary/20 hover:bg-text-primary/40",
                )}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
