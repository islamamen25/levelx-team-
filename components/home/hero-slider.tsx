"use client";

import { useState, useEffect, useCallback, useRef, useMemo, useId, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { isRenderableImage } from "@/lib/images";
import type {
  HeroSlideOverride, HeroSlideLayout, HeroDesktopAspectRatio, HeroMobileAspectRatio,
} from "@/lib/store-config";

/* ─────────────────────────────────────────────────────────────────────────────
   HERO (2026-12, colours after Back Market's home page)

   The Builder's slides (Storefront Builder → Hero → Edit content; empty ⇒
   DEFAULT_SLIDES below) rotate every 5 s. Each slide picks one of two layouts
   (`HeroSlideOverride.layout`, chosen per slide in the Builder since 2026-12-13):

   · "split" (the default) — a neon block (--color-accent-lime, #C1F11D, the logo's core), rounded 24px,
     inset within the page margins. Start side: tag, headline, subtitle and an ink
     "Shop now" button (ink on lime, never white text on lime). End side: the slide's
     image in a half-width frame, straight on the lime. That frame is narrow, so it
     uses the slide's MOBILE image at every breakpoint, shaped by its mobile aspect
     ratio. A cut-out product shot on a transparent background looks best.
   · "full" — the image alone, the same width and rounding as the lime block, like
     the banner hero this site had before: desktop image and ratio on wide landscape
     screens, mobile image and ratio otherwise (art direction via <picture>/<source>,
     sized by .hero-slide-frame in globals.css). Any words are in the image.

   The copy is site copy, in messages/*.json under "hero", not per slide. It is
   rendered ONCE — one lime block that every split slide's image crossfades inside —
   so the page has one headline, not one per slide. Full slides crossfade over it.
   With no split slide at all, the headline stays in the page as a visually hidden
   heading, so the home page still has its <h1>.

   Whichever slide is active is in normal flow and sets the hero's height; the others
   are stacked at its top, transparent and `inert`. Mixing layouts therefore changes
   the hero's height between slides.

   A grey block with lime only on the button was tried side by side on 2026-12-13;
   the owner kept the full lime block.
───────────────────────────────────────────────────────────────────────────── */

interface HeroSlide {
  layout:       HeroSlideLayout;
  desktopImage: string;
  mobileImage:  string;   // always resolved — falls back to desktopImage
  desktopRatio: HeroDesktopAspectRatio;
  mobileRatio:  HeroMobileAspectRatio;
  imageAlt?:    string;
  href?:        string;
}

function builtIn(image: string, imageAlt: string, href: string): HeroSlide {
  return {
    layout: "split", desktopImage: image, mobileImage: image,
    desktopRatio: "wide-banner", mobileRatio: "square", imageAlt, href,
  };
}

const DEFAULT_SLIDES: HeroSlide[] = [
  builtIn("https://images.unsplash.com/photo-1571380401583-72ca84994796?w=1200&q=80&fit=crop", "Black smartphone", "/products"),
  builtIn("https://images.unsplash.com/photo-1512296014055-b49bbcd707d2?w=1200&q=80&fit=crop", "Silver MacBook", "/products?brand=Apple&category=Laptops"),
  builtIn("https://images.unsplash.com/photo-1622297845775-5ff3fef71d13?w=1200&q=80&fit=crop", "White PlayStation 5 console and controller", "/products?category=Consoles"),
];

const AUTO_MS = 5000;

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
    have no alt text (images-only by design), so a linked one is named "Slide N". The
    focus ring is drawn inside, because the frames around it clip their overflow. */
function SlideLink({ slide, index, locale, children }: {
  slide: HeroSlide; index: number; locale: string; children: ReactNode;
}) {
  if (!slide.href) return <>{children}</>;
  return (
    <Link
      href={slide.href as never}
      locale={locale as "en" | "ar"}
      aria-label={!slide.imageAlt ? (locale === "ar" ? `الشريحة ${index + 1}` : `Slide ${index + 1}`) : undefined}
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
  /** Render the headline as the page's <h1>. The home page passes true whenever the
      hero section is visible, and drops its own visually-hidden <h1>. */
  asH1?: boolean;
}

export function HeroSlider({ locale, slides: slidesOverride, asH1 = false }: HeroSliderProps) {
  const t = useTranslations("hero");
  const isAr = locale === "ar";
  const Heading = asH1 ? "h1" : "h2";
  // Unique per instance, so two heroes on one page don't share an id.
  const titleId = useId();

  // Memoized so `go` below gets a stable `slides.length` dependency (React Compiler).
  const slides = useMemo<HeroSlide[]>(() => {
    const overrideSlides = (slidesOverride ?? [])
      .filter((s) => isRenderableImage(s.desktop_image_url))
      .map((s): HeroSlide => ({
        layout:       s.layout ?? "split",
        desktopImage: s.desktop_image_url,
        mobileImage:  isRenderableImage(s.mobile_image_url) ? s.mobile_image_url! : s.desktop_image_url,
        desktopRatio: s.desktop_aspect_ratio ?? "wide-banner",
        mobileRatio:  s.mobile_aspect_ratio ?? "square",
        href:         s.href?.trim() || undefined,
      }));
    return overrideSlides.length > 0 ? overrideSlides : DEFAULT_SLIDES;
  }, [slidesOverride]);

  const [current, setCurrent] = useState(0);
  const [paused,  setPaused]  = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Derived, not stored: the slide count can shrink while the page is open.
  const safeCurrent = ((current % slides.length) + slides.length) % slides.length;
  const splitActive = slides[safeCurrent].layout === "split";
  const hasSplit    = slides.some((s) => s.layout === "split");

  // The image inside the lime block: the active slide if it's split, otherwise the last
  // split slide before it — so the block keeps its picture while a full slide covers it.
  let splitShown = -1;
  for (let k = 0; k < slides.length; k++) {
    const j = (safeCurrent - k + slides.length) % slides.length;
    if (slides[j].layout === "split") { splitShown = j; break; }
  }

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
      <div onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
        {/* Clips a taller outgoing layer while it fades over a shorter incoming one. */}
        <div className="relative overflow-hidden">
          {hasSplit ? (
            <div aria-hidden={!splitActive} inert={!splitActive} className={layerClass(splitActive)}>
              <div className="relative overflow-hidden rounded-[24px] bg-accent-lime p-8 text-text-on-lime md:p-12">
                <div className="relative grid items-center gap-10 md:grid-cols-[1.1fr_1fr] md:gap-12">
                  {/* ── Copy ── */}
                  <div className="relative z-10 max-w-xl">
                    {/* Mono, uppercase and tracking are Latin devices: JetBrains Mono has no
                        Arabic, and tracking breaks Arabic joins. Arabic gets the body face. */}
                    <p className="text-sm text-text-secondary ltr:font-mono ltr:text-xs ltr:uppercase ltr:tracking-wider">
                      {t("tag")}
                    </p>
                    <Heading
                      id={titleId}
                      className="mt-4 text-balance font-heading text-4xl font-bold leading-tight md:text-5xl"
                    >
                      {t("title")}
                    </Heading>
                    <p className="mt-4 max-w-md text-pretty text-base leading-relaxed text-text-secondary md:text-lg">
                      {t("subtitle")}
                    </p>
                    <Link
                      href="/products"
                      locale={locale as "en" | "ar"}
                      className="mt-8 inline-flex items-center rounded-full bg-text-primary px-8 py-3.5 text-base font-bold text-text-inverse transition-colors duration-200 hover:bg-text-secondary"
                    >
                      {t("cta")}
                    </Link>
                  </div>

                  {/* ── Product frame: the split slides' images crossfade here ── */}
                  <div
                    className="relative mx-auto w-full max-w-[440px] overflow-hidden rounded-2xl transition-[aspect-ratio] duration-300"
                    style={{ aspectRatio: mobileRatioCSS(slides[splitShown].mobileRatio) }}
                  >
                    {slides.map((s, i) => s.layout === "split" && (
                      <div
                        key={i}
                        aria-hidden={i !== splitShown}
                        inert={i !== splitShown}
                        className={cn(
                          "absolute inset-0 transition-opacity duration-700 ease-in-out",
                          i === splitShown ? "z-10 opacity-100" : "pointer-events-none z-0 opacity-0",
                        )}
                      >
                        <SlideLink slide={s} index={i} locale={locale}>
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
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <Heading id={titleId} className="sr-only">{t("title")}</Heading>
          )}

          {slides.map((s, i) => s.layout === "full" && (
            <div key={i} aria-hidden={i !== safeCurrent} inert={i !== safeCurrent} className={layerClass(i === safeCurrent)}>
              <div
                className="hero-slide-frame overflow-hidden rounded-[24px] bg-bg-card"
                style={{
                  ["--hero-aspect-mobile" as string]:  mobileRatioCSS(s.mobileRatio),
                  ["--hero-aspect-desktop" as string]: desktopRatioCSS(s.desktopRatio),
                }}
              >
                <SlideLink slide={s} index={i} locale={locale}>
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
                aria-label={isAr ? `الشريحة ${i + 1}` : `Slide ${i + 1}`}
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
