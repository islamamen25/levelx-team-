import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Discount and product badges — the only place neon appears on a product.
 *
 * variant="default"  Graphite fill, neon text (bg-badge / text-on-badge). Use it in
 *                    grids, carousels, product cards and the product page.
 * variant="featured" Neon fill, Graphite text. ONE featured offer per page, never in
 *                    a grid. `onPhoto` adds a 2px Graphite ring so the neon keeps an
 *                    edge on a white product photo (neon on white is 1.1 : 1).
 *
 * Badge text is short by design ("−20%", "عرض", "Bestseller"); long text wraps to two
 * lines in a circle and is clipped. `dir="auto"` sits on the inner text, never on the
 * badge itself: callers place it with logical insets (start-*, end-*), and a
 * direction on the badge would flip which corner "end" means for Latin-only text.
 */

type Variant = "default" | "featured";

const VARIANT: Record<Variant, string> = {
  default:  "bg-badge text-on-badge",
  featured: "bg-accent-lime text-text-on-lime",
};

function ring(variant: Variant, onPhoto?: boolean) {
  return variant === "featured" && onPhoto ? "ring-2 ring-brand-graphite" : "";
}

export function DiscountBadge({
  text,
  variant = "default",
  shape = "pill",
  size = "md",
  onPhoto,
  icon,
  className,
}: {
  text: string;
  variant?: Variant;
  /** circle: the admin's round sticker. pill: the inline "−20%" tag. */
  shape?: "circle" | "pill";
  size?: "md" | "lg";
  onPhoto?: boolean;
  icon?: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        VARIANT[variant],
        ring(variant, onPhoto),
        "inline-flex items-center justify-center font-heading font-bold leading-tight",
        shape === "circle"
          ? cn("rounded-full text-center", size === "lg" ? "size-20 p-2 text-base" : "size-14 p-1.5 text-xs")
          : cn("gap-1 rounded-full", size === "lg" ? "px-2.5 py-1 text-sm" : "px-2 py-0.5 text-[11px]"),
        className,
      )}
    >
      {icon}
      <span dir="auto" className={shape === "circle" ? "line-clamp-2 break-words" : undefined}>
        {text}
      </span>
    </span>
  );
}

/** "Bestseller", "New" … on a product photo or card. Same variants as DiscountBadge. */
export function ProductBadge({
  text,
  variant = "default",
  onPhoto,
  className,
}: {
  text: string;
  variant?: Variant;
  onPhoto?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        VARIANT[variant],
        ring(variant, onPhoto),
        "inline-flex items-center rounded-full px-3 py-1 text-xs font-bold",
        className,
      )}
    >
      <span dir="auto">{text}</span>
    </span>
  );
}

/** "−20%" with a real minus sign (U+2212), as the brand sets discounts. */
export function discountLabel(percent: number): string {
  return `−${percent}%`;
}

/** The admin's badge text for a product: the given variant's, else the first variant
    that has one. Blank text counts as none — an empty field is the "off" switch. */
export function pickDiscountBadge(
  variants: { discount_badge: string | null }[],
  preferred?: { discount_badge: string | null },
): string | null {
  const first = [preferred, ...variants].find((v) => v?.discount_badge?.trim());
  return first?.discount_badge?.trim() ?? null;
}
