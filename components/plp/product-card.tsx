"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Check, Plus, Zap } from "lucide-react";
import { formatEGP } from "@/lib/format";
import { useCartStore } from "@/lib/cart-store";
import { DiscountBadge, discountLabel, pickDiscountBadge } from "@/components/ui/discount-badge";
import type { DbProduct, DbVariant } from "@/lib/supabase";
import { BidiName } from "@/components/ui/bidi-name";

interface ProductCardProps {
  product: DbProduct;
  variants: DbVariant[];
  locale: string;
}

export function ProductCard({ product, variants, locale }: ProductCardProps) {
  const t = useTranslations("plp");
  const tCommon = useTranslations("common");
  const cheapest = variants.reduce<DbVariant | undefined>((best, v) => {
    const p = v.sale_price ?? v.price;
    if (!best) return v;
    return p < (best.sale_price ?? best.price) ? v : best;
  }, undefined);

  const price    = cheapest ? (cheapest.sale_price ?? cheapest.price) : 0;
  const original = cheapest?.price ?? 0;
  const hasSale  = cheapest?.sale_price != null && cheapest.sale_price < original;
  const discount = hasSale ? Math.round(((original - price) / original) * 100) : 0;
  // The admin's round badge (variant "Discount badge" field). When set it is THE
  // discount marker on the photo, so the automatic -x% / flash-deal tag steps aside.
  const sticker  = pickDiscountBadge(variants, cheapest);
  const isFlash  = !sticker && discount >= 25;
  const saving   = hasSale ? original - price : 0;
  const image    = (product.images as string[])?.[0];

  const addItem = useCartStore((s) => s.addItem);
  const [added, setAdded] = useState(false);

  // Cheapest variant is what the card prices, so it is what the card adds. `key` is the
  // variant id — the same key the PDP uses — so adding here and there merges into one
  // cart line instead of duplicating it.
  const canAdd = !!cheapest && cheapest.stock_quantity !== 0;

  function handleAdd() {
    if (!cheapest) return;
    const attrs = (cheapest.attributes as Record<string, string>) ?? {};
    addItem({
      key:         cheapest.id,
      productId:   product.id,
      productName: product.name,
      brand:       product.brand ?? "",
      slug:        product.slug ?? "",
      variantId:   cheapest.id,
      specs:       attrs.storage ?? cheapest.condition,
      colour:      attrs.color ?? "",   // key is `color` — `colour` was always empty
      condition:   cheapest.condition,
      price,
      gradient:    "",   // unused since 2026-12-14 (no gradients); kept so saved carts still parse
    });
    setAdded(true);
    setTimeout(() => setAdded(false), 2000);
  }

  return (
    // Card shell is a plain div: the add button must be a sibling of the link, not a
    // descendant. It used to be a <div> *inside* this <Link> styled to look like a
    // button — so it had no handler, could not be focused or activated by keyboard, and
    // clicking it just navigated to the product page.
    // White card with a hairline and a soft lift on hover. Product photos are shown
    // as they are: no blend modes or filters (brand rule — first images are clean
    // white-background shots).
    <div className="group flex flex-col overflow-hidden rounded-xl border border-border-subtle bg-bg-primary transition-shadow duration-200 hover:shadow-md">
      <Link
        href={`/products/${product.slug}`}
        locale={locale as "en" | "ar"}
        className="flex flex-1 flex-col"
      >
      {/* Image area */}
      <div className="relative aspect-[4/3] overflow-hidden">
        {/* Discount markers: Graphite with neon text (DiscountBadge default). */}
        {isFlash && (
          <DiscountBadge
            text={t("flashDeal")}
            icon={<Zap className="h-3 w-3 fill-current" strokeWidth={0} aria-hidden />}
            className="absolute start-3 top-3 z-10"
          />
        )}
        {!sticker && !isFlash && discount > 0 && (
          <DiscountBadge text={discountLabel(discount)} className="absolute start-3 top-3 z-10" />
        )}
        {sticker && <DiscountBadge text={sticker} shape="circle" className="absolute end-2 top-2 z-10" />}
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={image}
            alt={product.name}
            className="h-full w-full object-contain p-3"
            loading="lazy"
          />
        ) : (
          <div
            aria-hidden
            className="absolute inset-0 flex items-center justify-center text-[11px] font-semibold uppercase tracking-wider text-slate/40"
          >
            {product.brand}
          </div>
        )}
      </div>

      {/* Body */}
      <div className="flex flex-1 flex-col gap-1 p-3 pb-0">
        {/* dir="auto" إلزامي: اسم المنتج يأتي من الـ DB وقد يكون لاتينياً
            داخل صفحة RTL، فتنتقل الأرقام لآخر السلسلة —
            "3-in-1 Multi USB Charging Cable" ← "in-1 Multi USB Charging Cable-3".
            min-h-[2.5rem] يحجز ارتفاع سطرين دايماً — من غيره اسم قصير بيرفع
            السعر لفوق واسم طويل بينزّله، فالكروت جنب بعض في نفس الصف بتطلع
            مش متسقة حتى لو قواعدها متساوية. */}
        <h3 dir="auto" className="line-clamp-2 min-h-[2.5rem] text-sm font-semibold leading-snug text-ceramic">
          <BidiName text={product.name} />
        </h3>

        {/* دايماً بتترندر (مش {product.brand && ...}) عشان تحجز سطر ثابت
            حتى لو المنتج من غير براند — نفس السبب: اتساق الصف مش وجود القيمة. */}
        <p dir="auto" className="text-[11px] text-slate">{product.brand || " "}</p>

        <div className="mt-1 flex items-baseline gap-2">
          {/* Price is always Graphite and bold; a discount shows as the old price,
              muted and struck through, plus the badge on the photo. */}
          <span className="font-heading text-base font-bold text-text-primary">
            {formatEGP(price, locale)}
          </span>
          {hasSale && (
            <span className="text-xs text-text-muted line-through">{formatEGP(original, locale)}</span>
          )}
        </div>

        {isFlash && saving > 0 && (
          <p dir="auto" className="text-xs font-semibold text-text-primary">
            {t("save", { amount: formatEGP(saving, locale) })}
          </p>
        )}

      </div>
      </Link>

      {/* Add to cart — sibling of the link so it is a real, focusable control. */}
      <div className="px-3 pb-3 pt-2">
        <button
          type="button"
          onClick={handleAdd}
          disabled={!canAdd}
          aria-label={`${tCommon("addToCart")} — ${product.name}`}
          // Colours come from the Builder (Theme → "Add to cart" button), as CSS vars
          // set by buildThemeCSS() in lib/store-config.ts. The fallbacks are the
          // default style: Graphite, neon with Graphite text on hover AND on
          // keyboard focus. "Added" keeps the button's colours; only the label
          // changes (check + "Added") for 2 s — no green button.
          className={[
            "flex w-full items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold transition-colors duration-150",
            "disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none",
            "bg-[var(--cart-btn-bg,var(--color-action))] text-[var(--cart-btn-fg,var(--color-text-inverse))]",
            "enabled:hover:bg-[var(--cart-btn-hover-bg,var(--color-accent-lime))] enabled:hover:text-[var(--cart-btn-hover-fg,var(--color-text-on-lime))]",
            "enabled:focus-visible:bg-[var(--cart-btn-hover-bg,var(--color-accent-lime))] enabled:focus-visible:text-[var(--cart-btn-hover-fg,var(--color-text-on-lime))]",
            "focus-visible:ring-2 focus-visible:ring-brand-graphite focus-visible:ring-offset-2",
          ].join(" ")}
        >
          {added ? (
            <>
              <Check className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden />
              {tCommon("added")}
            </>
          ) : (
            <>
              <Plus className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden />
              {canAdd ? tCommon("addToCart") : tCommon("outOfStock")}
            </>
          )}
        </button>
      </div>
    </div>
  );
}
