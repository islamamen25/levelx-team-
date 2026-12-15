"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, Play, Star } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { BidiName } from "@/components/ui/bidi-name";
import { cn } from "@/lib/utils";

export interface StoryItem {
  video?:   string;
  poster?:  string;
  name?:    string;
  quote?:   string;
  rating?:  number;
  product?: { name: string; slug: string; image?: string };
}

interface CustomerStoriesCarouselProps {
  locale:  string;
  titleId: string;
  title:   string;
  items:   StoryItem[];
}

/** The play button that had the focus is replaced by the player: hand the focus over.
    Declared here so it runs once per player, not on every render of the row. */
function focusPlayer(el: HTMLVideoElement | null) {
  el?.focus({ preventScroll: true });
}

/**
 * A row of customer cards: the video (or photo), what they said, and what they bought.
 *
 * No video is requested before its play button is pressed: until then there is only a
 * still image and no <video> element. Every play uses the store's monthly download
 * allowance (lib/videos.ts). One plays at a time, because starting another removes the
 * first.
 */
export function CustomerStoriesCarousel({ locale, titleId, title, items }: CustomerStoriesCarouselProps) {
  const t = useTranslations("home.stories");
  const isAr = locale === "ar";
  const rowRef = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState<number | null>(null);
  // Whether the row is at its first / last card. Both ⇒ everything fits: no arrows.
  const [edges, setEdges] = useState({ start: true, end: true });

  const updateEdges = useCallback(() => {
    const el = rowRef.current;
    if (!el) return;
    // In Arabic scrollLeft counts down from 0, hence the absolute value.
    const pos = Math.abs(el.scrollLeft);
    setEdges({ start: pos <= 4, end: pos >= el.scrollWidth - el.clientWidth - 4 });
  }, []);

  useEffect(() => {
    const el = rowRef.current;
    if (!el) return;
    const observer = new ResizeObserver(updateEdges); // also fires once on observe()
    observer.observe(el);
    return () => observer.disconnect();
  }, [updateEdges]);

  function move(step: 1 | -1) {
    const el = rowRef.current;
    const card = el?.firstElementChild as HTMLElement | null | undefined;
    if (!el || !card) return;
    el.scrollBy({ left: step * (isAr ? -1 : 1) * (card.offsetWidth + 16), behavior: "smooth" });
  }

  const arrow = "flex h-10 w-10 items-center justify-center rounded-full border transition-colors disabled:opacity-30";

  return (
    <section className="bg-bg-primary py-10 md:py-14" aria-labelledby={titleId}>
      <div className="container-px mx-auto">
        <h2
          id={titleId}
          dir="auto"
          className="mb-6 text-ceramic"
          style={{ fontSize: "clamp(1.4rem, 2.8vw, 2rem)", fontWeight: 800, letterSpacing: isAr ? undefined : "-0.015em" }}
        >
          {title}
        </h2>

        <div
          ref={rowRef}
          onScroll={updateEdges}
          className="flex snap-x snap-mandatory gap-4 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {items.map((item, i) => (
            <article
              key={i}
              className="flex w-[78vw] max-w-[300px] shrink-0 snap-start flex-col overflow-hidden rounded-2xl border border-border-subtle bg-bg-primary"
            >
              {/* ── Video or photo ── */}
              {/* With no words under it, it grows to the height of the other cards. */}
              <div className={cn("relative aspect-3/4 bg-brand-graphite", !item.quote && !item.rating && "grow")}>
                {playing === i && item.video ? (
                  // `contain`: whatever shape the phone recorded, nobody's head is cut off.
                  <video
                    src={item.video}
                    controls
                    autoPlay
                    playsInline
                    ref={focusPlayer}
                    className="absolute inset-0 h-full w-full object-contain"
                  />
                ) : (
                  <>
                    {item.poster && (
                      <Image
                        src={item.poster}
                        alt=""
                        fill
                        sizes="(max-width: 400px) 78vw, 300px"
                        className="object-cover"
                      />
                    )}
                    {item.name && (
                      // dir="auto" on the inner span only: on the positioned one it would
                      // also decide which side `start-3` is, per name.
                      <span className="absolute start-3 top-3 max-w-[calc(100%-1.5rem)] truncate rounded-md bg-bg-primary px-2 py-1 text-sm font-semibold text-text-primary">
                        <span dir="auto">{item.name}</span>
                      </span>
                    )}
                    {item.video && (
                      <button
                        type="button"
                        onClick={() => setPlaying(i)}
                        aria-label={item.name ? t("playNamed", { name: item.name }) : t("play")}
                        className="group absolute inset-0 flex items-center justify-center focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-text-inverse"
                      >
                        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-bg-primary text-text-primary transition-transform duration-200 group-hover:scale-105 motion-reduce:transition-none">
                          {/* ms-0.5 would flip in Arabic; the triangle always points right. */}
                          <Play className="ml-0.5 h-6 w-6 fill-current" strokeWidth={0} aria-hidden />
                        </span>
                      </button>
                    )}
                  </>
                )}
              </div>

              {/* ── What they said ── */}
              {(item.quote || item.rating) && (
                <div className="flex flex-1 flex-col justify-between gap-3 bg-brand-graphite p-4 text-text-inverse">
                  {item.quote && (
                    <p dir="auto" className="break-words text-sm leading-relaxed">{item.quote}</p>
                  )}
                  {item.rating && (
                    <div className="flex items-center gap-1" role="img" aria-label={t("rating", { rating: item.rating })}>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Star
                          key={n}
                          className={cn("h-4 w-4", n <= item.rating! && "fill-current")}
                          strokeWidth={1.5}
                          aria-hidden
                        />
                      ))}
                      <span dir="ltr" className="ms-1.5 text-sm font-semibold" aria-hidden>{item.rating}/5</span>
                    </div>
                  )}
                </div>
              )}

              {/* ── What they bought ── */}
              {item.product && (
                <Link
                  href={`/products/${item.product.slug}` as never}
                  locale={locale as "en" | "ar"}
                  className="group flex items-center gap-3 p-4 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-text-primary"
                >
                  {item.product.image && (
                    <Image
                      src={item.product.image}
                      alt=""
                      width={56}
                      height={56}
                      className="h-14 w-14 shrink-0 object-contain"
                    />
                  )}
                  <span dir="auto" className="line-clamp-2 min-w-0 text-sm font-medium text-text-primary group-hover:underline">
                    <BidiName text={item.product.name} />
                  </span>
                </Link>
              )}
            </article>
          ))}
        </div>

        {/* Arrows under the row, on the end side, like the other home rows. */}
        {!(edges.start && edges.end) && (
          <div className="mt-6 hidden items-center justify-end gap-2 md:flex">
            <button
              type="button"
              aria-label={t("previous")}
              onClick={() => move(-1)}
              disabled={edges.start}
              className={cn(arrow, "border-border-strong bg-bg-primary text-text-primary hover:border-text-primary")}
            >
              <ChevronLeft className="h-5 w-5 rtl:rotate-180" strokeWidth={2} />
            </button>
            <button
              type="button"
              aria-label={t("next")}
              onClick={() => move(1)}
              disabled={edges.end}
              className={cn(arrow, "border-action bg-action text-text-inverse hover:bg-action-hover")}
            >
              <ChevronRight className="h-5 w-5 rtl:rotate-180" strokeWidth={2} />
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
