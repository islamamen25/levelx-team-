"use client";

import { Lock, Plus } from "lucide-react";
import type { SavedCartButton } from "@/lib/surfaces";

export interface ThemeConfig {
  primary:   string;
  secondary: string;
  accent:    string;
  surface:   string;
  radius:    string;
  /** LEGACY, no effect — see ThemeConfig in lib/store-config.ts. Saved back untouched. */
  cart_button?: SavedCartButton;
  /** The search bar's example text. Edited in builder-client.tsx. */
  search_hint_ar?: string;
  search_hint_en?: string;
}

/* The storefront palette is fixed in app/globals.css (the LEVEL X brand palette). This tab
   used to offer presets and free colour pickers whose values overrode the design tokens at
   runtime; that override was removed in lib/store-config.ts › buildThemeCSS(), so the
   pickers would do nothing. The tab shows the fixed palette instead, and so it takes no
   props: builder-client.tsx saves the `store_configuration.theme` row back as it was.

   The "Add to cart" button had a two-option picker here until 2026-12-15, when the owner
   fixed its colours (lib/cart-button.ts). It is now a read-only sample too. */

const CART_BUTTON_STATES: { label: string; colours: [string, string] }[] = [
  { label: "Normal",  colours: ["#121416", "#FFFFFF"] },
  { label: "Hover",   colours: ["#C1F11D", "#121416"] },
  { label: "Pressed", colours: ["#A3CE00", "#121416"] },
];

function CartButtonSample({ colours, label }: { colours: [string, string]; label: string }) {
  return (
    <span
      className="flex items-center justify-center gap-1 rounded-lg py-1.5 text-[10px] font-semibold"
      style={{ backgroundColor: colours[0], color: colours[1] }}
    >
      <Plus className="h-3 w-3" strokeWidth={2.5} aria-hidden />
      {label}
    </span>
  );
}

const PALETTE: { name: string; hex: string[]; role: string }[] = [
  { name: "White",       hex: ["#FFFFFF"], role: "Page, header, cards" },
  { name: "Light grey",  hex: ["#F5F5F6"], role: "Section panels, service rows, pill tabs" },
  { name: "Border grey", hex: ["#E8E9EC"], role: "Dividers, card hover" },
  { name: "Graphite",    hex: ["#121416"], role: "Text, buttons, badges, dark sections" },
  { name: "Steel",       hex: ["#2D3038"], role: "Body text, hover" },
  { name: "Muted",       hex: ["#4A4E58"], role: "Labels and metadata" },
  { name: "Neon",        hex: ["#C1F11D"], role: "Logo core, button hover, the Signal Neon hero or one campaign section" },
  { name: "Status",      hex: ["#1E7A46", "#B45309", "#C42B2B"], role: "In stock, low stock, errors (small text only)" },
];

export function ThemeEditor() {
  return (
    <div className="space-y-5">
      <div className="space-y-2.5 rounded-xl border border-[var(--color-iron)] bg-white p-4">
        <div>
          <p className="text-sm font-bold text-[var(--color-ceramic)]">Add-to-cart buttons</p>
          <p className="mt-0.5 text-xs text-[var(--color-slate)]">
            Fixed by the brand owner: Graphite, Signal Neon on hover.
          </p>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {CART_BUTTON_STATES.map(({ label, colours }) => (
            <CartButtonSample key={label} colours={colours} label={label} />
          ))}
        </div>
      </div>

      <div className="flex items-start gap-3 rounded-xl border border-[var(--color-iron)] bg-[var(--color-obsidian)] p-4">
        <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-ceramic)]" strokeWidth={2} />
        <div>
          <p className="text-sm font-bold text-[var(--color-ceramic)]">The store colours are fixed</p>
          <p className="mt-1 text-xs leading-relaxed text-[var(--color-slate)]">
            The LEVEL X palette is set in code so every page follows the same rules. Each colour
            below has one job. To change a colour, change the design tokens in{" "}
            <span className="font-mono">app/globals.css</span>.
          </p>
        </div>
      </div>

      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {PALETTE.map(({ name, hex, role }) => (
          <li
            key={name}
            className="flex items-center gap-3 rounded-xl border border-[var(--color-iron)] bg-white p-3"
          >
            <span className="flex h-10 w-10 shrink-0 overflow-hidden rounded-lg ring-1 ring-black/10" aria-hidden>
              {hex.map((h) => (
                <span key={h} className="h-full flex-1" style={{ backgroundColor: h }} />
              ))}
            </span>
            <div className="min-w-0">
              <p className="text-xs font-bold text-[var(--color-ceramic)]">
                {name} <span className="font-mono font-normal text-[var(--color-slate)]">{hex.join(" · ")}</span>
              </p>
              <p className="truncate text-[11px] text-[var(--color-slate)]">{role}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export const DEFAULT_THEME: ThemeConfig = {
  primary:   "#121416",
  secondary: "#2D3038",
  accent:    "#C1F11D",
  surface:   "#FFFFFF",
  radius:    "0.75rem",
};
