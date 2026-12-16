"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { ShieldCheck, RotateCcw, Truck, Minus, Plus, ShoppingBag, CheckCircle2 } from "lucide-react";
import type { DbProduct, DbVariant, ProductCondition } from "@/lib/supabase";
import { cartLimit, useCartStore } from "@/lib/cart-store";
import { CART_BUTTON_COLOURS } from "@/lib/cart-button";
import { formatEGP } from "@/lib/format";
import { describeColor } from "@/lib/colors";
import { cn } from "@/lib/utils";
import type { Warranty } from "@/lib/warranty";
import { DiscountBadge, discountLabel } from "@/components/ui/discount-badge";
import { BidiName } from "@/components/ui/bidi-name";

interface ProductPanelProps {
  product: DbProduct;
  variants: DbVariant[];
  locale: string;
  /** This product's warranty (lib/warranty.ts): a period, "none" (no warranty — the
      warranty row is hidden), or null for the generic line. */
  warranty?: Warranty | null;
}

const CONDITION_ORDER: ProductCondition[] = ["Premium", "Excellent", "Good", "Fair"];

/* Option pills: white with a grey outline at rest; selected gets a 2px Graphite
   outline on light grey. The selected border is 2px and the resting
   one 1px; the selected padding is 1px smaller on each side so choosing an option
   doesn't nudge the row by a pixel. */
const OPTION_BASE =
  "flex items-center gap-2 rounded-xl bg-bg-primary text-sm text-text-primary transition-all cursor-pointer";
const OPTION_IDLE = "border border-border-strong px-4 py-3 hover:bg-bg-card";
const OPTION_SELECTED =
  "border-2 border-border-active bg-bg-card px-3.75 py-2.75 font-semibold";

/** Spec keys that repeat what the title already says; never shown as a spec pill. */
const PILL_SKIP = new Set(["brand", "model"]);
const PILL_MAX_CHARS = 24;
const PILL_COUNT = 4;

function attr(v: DbVariant, key: string): string | undefined {
  return (v.attributes as Record<string, string> | null)?.[key] || undefined;
}

export function ProductPanel({ product, variants, locale, warranty = null }: ProductPanelProps) {
  const t  = useTranslations("product");
  const tc = useTranslations("common");
  const tn = useTranslations("nav");
  const tCond = useTranslations("condition");
  const tCat = useTranslations("category");
  const loc = locale as "en" | "ar";

  // Derive available selectors from variants
  const conditions = CONDITION_ORDER.filter((c) =>
    variants.some((v) => v.condition === c),
  );
  const storageOptions = [...new Set(variants.map((v) => attr(v, "storage")).filter(Boolean))] as string[];
  const colorOptions   = [...new Set(variants.map((v) => attr(v, "color")).filter(Boolean))] as string[];

  const [activeCondition, setActiveCondition] = useState<ProductCondition>(conditions[0] ?? "Excellent");
  const [activeStorage, setActiveStorage] = useState<string>(storageOptions[0] ?? "");
  const [activeColor, setActiveColor] = useState<string>(colorOptions[0] ?? "");
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  /** The variant whose whole stock is already in the basket, after trying to add more. */
  const [cartFullFor, setCartFullFor] = useState<string | null>(null);
  const addItem = useCartStore((s) => s.addItem);
  const router = useRouter();

  // Best-matching variant for the current selectors. Colour used to be ignored
  // entirely — a product sold in Black and White always added whichever variant
  // came first. The fallbacks relax the least important selector first.
  const matchesColor   = (v: DbVariant) => activeColor === "" || attr(v, "color") === activeColor;
  const matchesStorage = (v: DbVariant) => activeStorage === "" || attr(v, "storage") === activeStorage;
  const activeVariant: DbVariant | undefined =
    variants.find((v) => v.condition === activeCondition && matchesStorage(v) && matchesColor(v)) ??
    variants.find((v) => v.condition === activeCondition && matchesColor(v)) ??
    variants.find((v) => v.condition === activeCondition) ??
    variants[0];

  if (!activeVariant) return null;

  const price     = activeVariant.sale_price ?? activeVariant.price;
  const original  = activeVariant.price;
  const hasSale   = activeVariant.sale_price != null && activeVariant.sale_price < activeVariant.price;
  const savings   = hasSale ? original - price : 0;
  const discountPct = hasSale ? Math.round((savings / original) * 100) : 0;
  const inStock   = activeVariant.stock_quantity > 0;
  // Choosing another colour or storage can land on a variant with less stock than the
  // quantity already picked, so the picked number is capped here rather than only on "+".
  const limit     = cartLimit(activeVariant.stock_quantity);
  const quantity  = Math.max(1, Math.min(qty, limit));

  // Price for each condition (cheapest variant of that condition)
  function conditionPrice(cond: ProductCondition): number {
    const v = variants
      .filter((v) => v.condition === cond)
      .sort((a, b) => (a.sale_price ?? a.price) - (b.sale_price ?? b.price))[0];
    return v ? (v.sale_price ?? v.price) : 0;
  }

  // Short spec values as mono pills under the title ("45W", "1x USB-C"). Long values
  // stay in the full spec table further down the page.
  const specPills = Object.entries((product.specs as Record<string, string> | null) ?? {})
    .filter(([k, v]) => !PILL_SKIP.has(k.toLowerCase()) && typeof v === "string" && v.length > 0 && v.length <= PILL_MAX_CHARS)
    .slice(0, PILL_COUNT)
    .map(([, v]) => v);

  const cartKey = `${activeVariant.id}`;

  function buildCartItem() {
    return {
      key: cartKey,
      productId: product.id,
      productName: product.name,
      brand: product.brand ?? "",
      slug: product.slug ?? "",
      variantId: activeVariant!.id,
      image: (product.images as string[] | null)?.[0],
      specs: attr(activeVariant!, "storage") ?? "",
      // The attribute key is `color` (see COWORK.md); this read `colour` before and
      // was always empty.
      colour: attr(activeVariant!, "color") ?? "",
      condition: activeVariant!.condition,
      price,
      gradient: "",   // unused since 2026-12-14 (no gradients); kept so saved carts still parse
      stock: activeVariant!.stock_quantity,
      qty: quantity,
    };
  }

  function handleAddToCart() {
    const addedQty = addItem(buildCartItem());
    setCartFullFor(addedQty < quantity ? activeVariant!.id : null);
    if (addedQty === 0) return;
    setAdded(true);
    setTimeout(() => setAdded(false), 2000);
  }

  function handleBuyNow() {
    addItem(buildCartItem());
    router.push({ pathname: "/checkout" }, { locale: loc });
  }

  const activeColorInfo = activeColor ? describeColor(activeColor, locale) : null;

  return (
    <div className="flex flex-col gap-6">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-1.5 text-xs text-text-muted" aria-label={tCat("breadcrumb")}>
        <Link href="/" locale={loc} className="hover:text-text-primary hover:underline underline-offset-4">
          {tc("brand")}
        </Link>
        <span aria-hidden>/</span>
        <Link href="/products" locale={loc} className="hover:text-text-primary hover:underline underline-offset-4">
          {tn("products")}
        </Link>
        <span aria-hidden>/</span>
        <span dir="auto" className="line-clamp-1 text-text-primary"><BidiName text={product.name} /></span>
      </nav>

      {/* Brand + title + spec pills */}
      <div>
        {product.brand && (
          <p className="mb-2 font-mono text-xs uppercase tracking-wider text-text-muted">
            {product.brand}
          </p>
        )}
        <h1 dir="auto" className="font-heading text-3xl font-bold leading-tight text-text-primary md:text-4xl">
          <BidiName text={product.name} />
        </h1>
        {specPills.length > 0 && (
          <ul className="mt-4 flex flex-wrap gap-2" role="list">
            {specPills.map((v) => (
              // dir="auto": on /ar the spec values are translated ("142 × 180 × 40 مم"),
              // and forcing LTR reverses them. Mono only on Latin pages, since
              // JetBrains Mono has no Arabic glyphs.
              <li
                key={v}
                dir="auto"
                className="rounded-full border border-border-subtle bg-bg-card px-3 py-1.5 text-xs text-text-primary ltr:font-mono"
              >
                {v}
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Colour — shown even with a single colour, so the customer knows which one
          they're getting. */}
      {colorOptions.length > 0 && (
        <div>
          <p className="mb-3 font-medium text-text-primary">
            {t("color")}
            {activeColorInfo && (
              <span className="ms-1.5 font-normal text-text-muted">{activeColorInfo.label}</span>
            )}
          </p>
          <div className="flex flex-wrap gap-3">
            {colorOptions.map((name) => {
              const { hex, label } = describeColor(name, locale);
              const selected = name === activeColor;
              return (
                <button
                  key={name}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setActiveColor(name)}
                  className={cn(OPTION_BASE, selected ? OPTION_SELECTED : OPTION_IDLE)}
                >
                  {hex && (
                    <span
                      className="h-4 w-4 rounded-full border border-black/10"
                      style={{ backgroundColor: hex }}
                      aria-hidden
                    />
                  )}
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Condition — only when the product actually offers a choice. A
          single-condition product (currently the whole catalog) showed one
          un-clickable card, so the section is hidden in that case. */}
      {conditions.length > 1 && (
        <div>
          <p className="mb-3 font-medium text-text-primary">{t("condition")}</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {conditions.map((cond) => {
              const selected = cond === activeCondition;
              return (
                <button
                  key={cond}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setActiveCondition(cond)}
                  className={cn(OPTION_BASE, "flex-col justify-center gap-0.5 text-center", selected ? OPTION_SELECTED : OPTION_IDLE)}
                >
                  <span className="text-sm">
                    {tCond(cond.toLowerCase() as "fair" | "good" | "excellent" | "premium")}
                  </span>
                  <span className="text-xs font-normal text-text-muted">
                    {formatEGP(conditionPrice(cond), locale)}
                  </span>
                </button>
              );
            })}
          </div>
          {/* "Every device comes with a warranty" — not on a product that has none. */}
          {warranty !== "none" && <p className="mt-2 text-xs text-text-muted">{t("conditionHelp")}</p>}
        </div>
      )}

      {/* Storage */}
      {storageOptions.length > 1 && (
        <div>
          <p className="mb-3 font-medium text-text-primary">{t("specs")}</p>
          <div className="flex flex-wrap gap-3">
            {storageOptions.map((opt) => {
              const selected = activeStorage === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setActiveStorage(opt)}
                  className={cn(OPTION_BASE, selected ? OPTION_SELECTED : OPTION_IDLE)}
                >
                  {opt}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Price + stock status — the status sits right next to the price and wraps
          onto its own line on narrow screens. */}
      <div>
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-heading text-3xl font-bold text-text-primary">{formatEGP(price, locale)}</span>
          {hasSale && (
            <>
              <span className="text-base text-text-muted line-through">{formatEGP(original, locale)}</span>
              <DiscountBadge text={discountLabel(discountPct)} size="lg" />
              {/* Savings pill, beside the price: Graphite with neon text, like every discount. */}
              <DiscountBadge text={`${t("savings")} ${formatEGP(savings, locale)}`} size="lg" />
            </>
          )}
          {/* Stock pill: light grey with a status-coloured label and dot. Status
              colours are for short text and small marks only — never lime here. */}
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full bg-bg-card px-2.5 py-1 text-xs font-bold",
              inStock ? "text-status-success" : "text-status-danger",
            )}
          >
            <span className={cn("h-1.5 w-1.5 flex-shrink-0 rounded-full", inStock ? "bg-status-success" : "bg-status-danger")} aria-hidden />
            {inStock ? t("inStock") : t("outOfStock")}
          </span>
        </div>
        {/* The variant's admin-written discount badge is a round badge on the main
            image (components/ui/discount-badge.tsx, via the page → Gallery). */}
      </div>

      {/* Quantity */}
      <div>
        <p className="mb-3 font-medium text-text-primary">{t("quantity")}</p>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setQty(quantity - 1)}
            disabled={quantity <= 1}
            aria-label="−"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-bg-card text-text-primary transition hover:bg-bg-card-alt disabled:opacity-40"
          >
            <Minus className="h-3.5 w-3.5" strokeWidth={2.5} />
          </button>
          <span className="w-8 text-center font-mono text-sm font-semibold text-text-primary">{quantity}</span>
          <button
            type="button"
            onClick={() => setQty(quantity + 1)}
            disabled={quantity >= limit}
            aria-label="+"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-bg-card text-text-primary transition hover:bg-bg-card-alt disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={2.5} />
          </button>
        </div>
        {inStock && (activeVariant.stock_quantity <= 5 || quantity >= activeVariant.stock_quantity) && (
          <p className="mt-1.5 text-xs font-semibold text-status-warning">
            {t("lowStock", { count: activeVariant.stock_quantity })}
          </p>
        )}
      </div>

      {/* CTAs — Graphite primary (the page's one primary; neon on hover, see
          lib/cart-button.ts), outlined secondary.
          "Added" keeps the button's colours; only the label changes for 2 s. */}
      <div className="flex flex-col gap-3">
        <button
          type="button"
          onClick={handleAddToCart}
          disabled={!inStock}
          className={cn(
            "flex w-full items-center justify-center gap-2 rounded-xl py-4 text-center font-bold active:scale-[0.99]",
            CART_BUTTON_COLOURS,
          )}
        >
          {added ? (
            <>
              <CheckCircle2 className="h-4 w-4" strokeWidth={2.5} />
              {tc("added")}
            </>
          ) : (
            <>
              <ShoppingBag className="h-4 w-4" strokeWidth={2} />
              {tc("addToCart")}
            </>
          )}
        </button>
        <button
          type="button"
          onClick={handleBuyNow}
          disabled={!inStock}
          className="w-full rounded-xl border-2 border-border-active py-3.5 font-bold text-text-primary transition-colors hover:bg-bg-card disabled:opacity-50"
        >
          {tc("buyNow")}
        </button>
        <p role="status" className="text-center text-xs font-semibold text-status-warning empty:hidden">
          {cartFullFor === activeVariant.id ? t("cartFull", { count: limit }) : null}
        </p>
      </div>

      {/* Service rows — light grey, Graphite icons and text. The warranty row states
          this product's period (its own, its specs' or the store default) and falls back
          to the generic line. A product with no warranty ("none") has no warranty row:
          the owner's choice (2026-12-14) — hide it rather than say "No warranty". */}
      <ul className="space-y-2" role="list">
        {[
          warranty === "none"
            ? null
            : {
                Icon: ShieldCheck,
                key: "warranty",
                title: warranty
                  ? t(warranty.unit === "year" ? "trust.warrantyYears" : "trust.warrantyMonths", { count: warranty.count })
                  : t("trust.warranty"),
                sub: warranty ? t("trust.warrantyThisSub") : t("trust.warrantySub"),
              },
          { Icon: RotateCcw, key: "returns",  title: t("trust.returns"),  sub: t("trust.returnsSub") },
          { Icon: Truck,     key: "delivery", title: t("trust.delivery"), sub: t("trust.deliverySub") },
        ].filter((row) => row !== null).map(({ Icon, key, title, sub }) => (
          <li key={key} className="flex items-center gap-3 rounded-xl bg-bg-card px-4 py-3.5">
            <Icon className="h-5 w-5 flex-shrink-0 text-text-primary" strokeWidth={1.75} />
            <div>
              <p className="text-sm font-semibold text-text-primary">{title}</p>
              <p className="text-xs text-text-muted">{sub}</p>
            </div>
          </li>
        ))}
      </ul>

      {/* SKU */}
      <p className="font-mono text-[11px] text-text-muted">
        {t("sku")}: {activeVariant.sku_code.toUpperCase()}
      </p>
    </div>
  );
}
