"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { DbProduct, DbVariant } from "@/lib/supabase";
import { ProductCard } from "@/components/plp/product-card";
import { isRenderableImage } from "@/lib/images";
import { cn } from "@/lib/utils";
import { BrandRow } from "@/components/home/brand-row";
import type { BrandLogoSize, BrandTile } from "@/lib/brand-logos";

interface TopBrandsCarouselProps {
  products: { product: DbProduct; variants: DbVariant[] }[];
  locale: string;
  /** Left lifestyle photo — Builder-editable. Falls back to DEFAULT_BRANDS_IMAGE when unset
      or when the host isn't in lib/images.ts's allowlist (cowork writes straight to the DB
      and skips the Builder's own validation, so this guard is load-bearing, not decorative). */
  imageUrl?: string;
  /** Builder → Side image → Show on phones: above the logos and products. Default shown. */
  showImageMobile?: boolean;
  /** The logo row, already resolved by brandTiles() (lib/brand-logos.ts). */
  brands: BrandTile[];
  logoSize: BrandLogoSize;
}

const DEFAULT_BRANDS_IMAGE = "https://images.unsplash.com/photo-1776919017122-8140e279c889?w=800&q=80&fit=crop";

export function TopBrandsCarousel({ products, locale, imageUrl, showImageMobile = true, brands, logoSize }: TopBrandsCarouselProps) {
  const isAr = locale === "ar";
  const heroImage = isRenderableImage(imageUrl) ? imageUrl! : DEFAULT_BRANDS_IMAGE;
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
    <section className="bg-white py-14 md:py-18" aria-labelledby="brands-title">
      <div className="container-px mx-auto">
        <h2
          id="brands-title"
          className="mb-6 text-ceramic"
          style={{ fontSize: "clamp(1.4rem, 2.8vw, 2rem)", fontWeight: 800, letterSpacing: "-0.015em" }}
        >
          {isAr ? "أفضل الماركات" : "Top brands"}
        </h2>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
          {/* Left: lifestyle image */}
          <div className={cn("relative min-h-[200px] overflow-hidden rounded-2xl md:col-span-4 md:block md:min-h-[460px]", !showImageMobile && "hidden")}>
            {/* No gradient/scrim here — it used to protect badges+a caption that were
                removed per earlier feedback, and kept purely darkened the admin's own
                uploaded photo with no legibility job left to do. Image only, as asked. */}
            <Image
              src={heroImage}
              alt=""
              fill
              sizes="(max-width: 768px) 100vw, 320px"
              className="object-cover"
            />
          </div>

          {/* Right column — min-w-0 overrides the grid item's default min-width:auto;
              see featured.tsx's right column for why this matters (a `width: max-content`
              row inside otherwise forces the grid track, and the page, to grow instead of
              the row scrolling in its own box). Same latent risk here, just not triggered
              yet at typical product counts — fixed defensively before it is. */}
          <div className="flex min-w-0 flex-col gap-4 md:col-span-8">
            <BrandRow brands={brands} size={logoSize} locale={locale} />

            {/* Product carousel */}
            <div className="relative">
              <div
                ref={scrollRef}
                onScroll={updateEdges}
                className="overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              >
                <div className="flex gap-3" style={{ width: "max-content" }}>
                  {products.map(({ product, variants }) => (
                    <div key={product.id} className="w-[220px] flex-shrink-0 lg:w-[240px]">
                      <ProductCard product={product} variants={variants} locale={locale} />
                    </div>
                  ))}
                </div>
              </div>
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
          </div>
        </div>
      </div>
    </section>
  );
}
