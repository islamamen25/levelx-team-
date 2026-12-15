/**
 * The colours of every "Add to cart" control — state, transition and focus classes only.
 * Size, radius, padding and font stay with each button.
 *
 * Owner decision, 2026-12-15 (not a dashboard choice): Graphite at rest, Signal Neon with
 * Graphite text on hover and keyboard focus, #A3CE00 while pressed, light grey when
 * disabled. No shadow, glow or gradient in any state. Tailwind applies `hover:` only on
 * devices that can hover, so a tap on a phone shows the pressed colour and never leaves
 * the button neon.
 *
 * The --cart-btn-* values come from buildThemeCSS() in lib/store-config.ts; the fallbacks
 * are the same colours.
 */
export const CART_BUTTON_COLOURS = [
  "transition-colors duration-200 ease-out shadow-none",
  "bg-[var(--cart-btn-bg,var(--color-action))] text-[var(--cart-btn-fg,var(--color-text-inverse))]",
  "enabled:hover:bg-[var(--cart-btn-hover-bg,var(--color-accent-lime))] enabled:hover:text-[var(--cart-btn-hover-fg,var(--color-text-on-lime))]",
  "enabled:focus-visible:bg-[var(--cart-btn-hover-bg,var(--color-accent-lime))] enabled:focus-visible:text-[var(--cart-btn-hover-fg,var(--color-text-on-lime))]",
  "enabled:active:bg-[var(--cart-btn-active-bg,var(--color-accent-lime-active))] enabled:active:text-[var(--cart-btn-active-fg,var(--color-text-on-lime))]",
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-graphite focus-visible:ring-offset-2 focus-visible:ring-offset-bg-primary",
  "disabled:cursor-not-allowed disabled:bg-bg-card-alt disabled:text-text-muted",
].join(" ");
