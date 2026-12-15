"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { DbProduct, DbVariant } from "@/lib/supabase";
import { ProductCard } from "@/components/plp/product-card";

interface FeaturedCarouselProps {
  deals: { product: DbProduct; variants: DbVariant[] }[];
  locale: string;
  title: string;
}

export function FeaturedCarousel({ deals, locale, title }: FeaturedCarouselProps) {
  const isAr = locale === "ar";
  const scrollRef = useRef<HTMLDivElement>(null);
  // Whether the row is at its first / last card.
  const [edges, setEdges] = useState({ start: true, end: false });

  const updateEdges = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    // In Arabic scrollLeft counts down from 0, hence the absolute value.
    const pos = Math.abs(el.scrollLeft);
    setEdges({ start: pos <= 10, end: pos >= el.scrollWidth - el.clientWidth - 10 });
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const observer = new ResizeObserver(updateEdges); // also fires once on observe()
    observer.observe(el);
    return () => observer.disconnect();
  }, [updateEdges]);

  function move(step: 1 | -1) {
    scrollRef.current?.scrollBy({ left: step * (isAr ? -260 : 260), behavior: "smooth" });
  }

  return (
    <div className="relative">
      <h2
        id="featured-title"
        className="mb-6 text-ceramic"
        style={{ fontSize: "clamp(1.4rem, 2.8vw, 2rem)", fontWeight: 800, letterSpacing: "-0.015em" }}
      >
        {title}
      </h2>

      <div
        ref={scrollRef}
        onScroll={updateEdges}
        className="overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <div className="flex gap-3" style={{ width: "max-content" }}>
          {deals.map(({ product, variants }) => (
            <div key={product.id} className="w-[220px] flex-shrink-0 lg:w-[240px]">
              <ProductCard product={product} variants={variants} locale={locale} />
            </div>
          ))}
        </div>
      </div>

      {/* Arrows sit below the row, not beside the title — matches Top Brands, and reads
          as an actual control instead of getting lost next to a small heading. */}
      <div className="mt-6 hidden items-center justify-end gap-2 md:flex">
        <button
          type="button"
          aria-label={isAr ? "السابق" : "Previous"}
          onClick={() => move(-1)}
          disabled={edges.start}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--color-iron)] bg-white text-ceramic transition-colors hover:border-ceramic disabled:opacity-30"
        >
          {/* الأسهم مرآة في RTL: flex يعكس ترتيب الأزرار تلقائياً تبعاً لـdir،
              فالشيفرون لازم يُقلَب بصرياً ليطابق اتجاه الحركة الجديد. */}
          <ChevronLeft className={`h-5 w-5 ${isAr ? "rotate-180" : ""}`} strokeWidth={2} />
        </button>
        <button
          type="button"
          aria-label={isAr ? "التالي" : "Next"}
          onClick={() => move(1)}
          disabled={edges.end}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-ceramic bg-ceramic text-white transition-colors hover:bg-ceramic/90 disabled:opacity-30"
        >
          <ChevronRight className={`h-5 w-5 ${isAr ? "rotate-180" : ""}`} strokeWidth={2} />
        </button>
      </div>
    </div>
  );
}
