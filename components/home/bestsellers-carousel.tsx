"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { DbProduct, DbVariant } from "@/lib/supabase";
import { ProductCard } from "@/components/plp/product-card";

interface BestsellersCarouselProps {
  products: { product: DbProduct; variants: DbVariant[] }[];
  locale: string;
}

export function BestsellersCarousel({ products, locale }: BestsellersCarouselProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  // Whether the row is at its first / last card.
  const [edges, setEdges] = useState({ start: true, end: false });
  const isAr = locale === "ar";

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
    <section className="bg-bg-panel py-14 md:py-18" aria-labelledby="bestsellers-title">
      <div className="container-px mx-auto">
        <h2
          id="bestsellers-title"
          className="mb-6 text-ceramic"
          style={{ fontSize: "clamp(1.4rem, 2.8vw, 2rem)", fontWeight: 800, letterSpacing: "-0.015em" }}
        >
          {isAr ? "الأكثر مبيعاً" : "Shop bestsellers"}
        </h2>

        <div
          ref={scrollRef}
          onScroll={updateEdges}
          className="overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          <div className="flex gap-4" style={{ width: "max-content" }}>
            {products.map(({ product, variants }) => (
              <div key={product.id} className="w-[240px] flex-shrink-0 lg:w-[260px]">
                <ProductCard product={product} variants={variants} locale={locale} />
              </div>
            ))}
          </div>
        </div>

        {/* Arrows sit below the row, not beside the title — matches Top Brands/Featured. */}
        <div className="mt-6 hidden items-center justify-end gap-2 md:flex">
          <button
            type="button"
            aria-label={isAr ? "السابق" : "Previous"}
            onClick={() => move(-1)}
            disabled={edges.start}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--color-iron)] bg-white text-ceramic transition-colors hover:border-ceramic disabled:opacity-30 disabled:hover:border-[var(--color-iron)]"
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
    </section>
  );
}
