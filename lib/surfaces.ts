/**
 * Named style choices for the Storefront Builder — client-safe: no server imports, so
 * the Builder (a client component) can use these helpers. lib/store-config.ts re-exports
 * everything here; it cannot be imported by client code itself because it holds the
 * "use cache" config fetch.
 *
 * Neon budget (brand owner, 2026-12-15)
 * · At most one static neon surface per viewport, and at most one large neon block per
 *   page. Static = neon that shows without interaction: a Signal Neon hero, a neon
 *   featured badge, a neon tile, a neon newsletter.
 * · Not counted: the logo's neon core, interaction states (Add to Cart hover, focus and
 *   pressed; text selection), and neon text on Graphite badges.
 * · Signal Neon hero: it is the first screen's neon surface. The featured category tile,
 *   badges and chips in that viewport stay Graphite or grey, and the newsletter is not
 *   neon at the same time.
 * · Standard hero: the page has no large neon block, unless the owner picks one campaign
 *   section (the newsletter's Neon option, for example).
 * · Volt and Soft lime are Signal Neon hero backgrounds only, never both on one screen.
 *
 * The rest of the colour rules are at the top of app/globals.css.
 */

/** The "Add to cart" button has one look, fixed by the brand owner on 2026-12-15: Graphite,
 *  Signal Neon on hover and keyboard focus, a darker neon while pressed. It is no longer a
 *  dashboard choice. The classes are in lib/cart-button.ts. */
export type CartButtonStyle = "two";

/** What a saved theme may still hold from when the Builder offered a choice. */
export type SavedCartButton = CartButtonStyle | "ink" | "lime";

/** CSS for the button: [background, text, hover background, hover text, pressed
 *  background, pressed text]. */
export const CART_BUTTON_VARS: Record<CartButtonStyle, [string, string, string, string, string, string]> = {
  two: [
    "var(--color-action)", "var(--color-text-inverse)",
    "var(--color-accent-lime)", "var(--color-text-on-lime)",
    "var(--color-accent-lime-active)", "var(--color-text-on-lime)",
  ],
};

/** Every saved cart_button value, old or unknown, as the one current style. */
export function cartButtonStyle(saved?: unknown): CartButtonStyle {
  void saved;
  return "two";
}

/** A named background for a home-page section or tile. Fixed choices only — the
 *  Builder never offers a free colour (brand rule, 2026-12-14).
 *  graphite — #121416, white text: the page's one dark block
 *  light    — #F5F5F6, Graphite text
 *  lime     — #C1F11D neon, Graphite text: one campaign section, and only while the
 *             hero is in its Standard style */
export type SectionSurface = "graphite" | "light" | "lime";

const SURFACE_HEX: Record<SectionSurface, [number, number, number]> = {
  graphite: [0x12, 0x14, 0x16],
  light:    [0xf5, 0xf5, 0xf6],
  lime:     [0xc1, 0xf1, 0x1d],
};

/** A saved colour as the nearest SectionSurface. Reads old free-colour values (e.g. a
    tile's `bg_color` hex) without rewriting them; the Builder writes the named choice
    the next time the admin saves. Returns undefined for anything that is not a hex. */
export function nearestSurface(hex: string | undefined | null): SectionSurface | undefined {
  if (!hex || !/^#[0-9a-fA-F]{6}$/.test(hex)) return undefined;
  const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  let best: SectionSurface = "light";
  let bestD = Infinity;
  for (const [name, ref] of Object.entries(SURFACE_HEX) as [SectionSurface, [number, number, number]][]) {
    const d = ref.reduce((sum, v, i) => sum + (v - rgb[i]) ** 2, 0);
    if (d < bestD) { bestD = d; best = name; }
  }
  return best;
}

/** A saved surface value as a current one; anything else ⇒ undefined (the default). */
export function sectionSurface(value: unknown): SectionSurface | undefined {
  return value === "graphite" || value === "light" || value === "lime" ? value : undefined;
}
