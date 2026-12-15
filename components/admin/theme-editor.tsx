"use client";

import { Lock, Plus } from "lucide-react";
import { cartButtonStyle, type CartButtonStyle } from "@/lib/surfaces";

export interface ThemeConfig {
  primary:   string;
  secondary: string;
  accent:    string;
  surface:   string;
  radius:    string;
  /** Product-card "Add to cart" colours — see CartButtonStyle in lib/store-config.ts. */
  cart_button?: CartButtonStyle;
}

/* The storefront palette is fixed in app/globals.css (the LEVEL X brand palette,
   2026-12-14). This tab used to offer presets and free
   colour pickers whose values overrode the design tokens at runtime; that override
   was removed in lib/store-config.ts › buildThemeCSS(), so the pickers would now
   silently do nothing. Rather than leave controls that don't work, the tab shows the
   fixed palette. `value` / `onChange` stay in the signature so builder-client.tsx is
   untouched and the saved `store_configuration.theme` row is preserved as-is.

   One setting here does work (2026-12-14): the colours of the product cards' "Add to
   cart" button. It is a choice between two fixed styles, not a free colour, so it
   stays inside the palette. A third style, a neon button at rest, was removed the same
   day — a grid of neon buttons breaks the one-neon-moment rule; a saved "lime" shows
   (and saves) as "two". */

const CART_BUTTON_OPTIONS: { value: CartButtonStyle; label: string; hint: string; rest: [string, string]; hover: [string, string] }[] = [
  { value: "two", label: "Two colours", hint: "Graphite, neon on hover and keyboard focus", rest: ["#121416", "#FFFFFF"], hover: ["#E6FF00", "#121416"] },
  { value: "ink", label: "Graphite",    hint: "Graphite only, Steel on hover",              rest: ["#121416", "#FFFFFF"], hover: ["#2D3038", "#FFFFFF"] },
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
  { name: "Neon",        hex: ["#E6FF00"], role: "Logo core, hero, button hover, one featured badge" },
  { name: "Status",      hex: ["#1E7A46", "#B45309", "#C42B2B"], role: "In stock, low stock, errors (small text only)" },
];

interface ThemeEditorProps {
  value: ThemeConfig;
  onChange: (theme: ThemeConfig) => void;
}

export function ThemeEditor({ value, onChange }: ThemeEditorProps) {
  const cartStyle = cartButtonStyle(value.cart_button);
  return (
    <div className="space-y-5">
      <div className="space-y-2.5 rounded-xl border border-[var(--color-iron)] bg-white p-4">
        <div>
          <p className="text-sm font-bold text-[var(--color-ceramic)]">Add-to-cart buttons</p>
          <p className="mt-0.5 text-xs text-[var(--color-slate)]">
            On the product cards and the product page. Graphite only, or Graphite that turns neon under the pointer and on keyboard focus. Save the page to apply.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Add to cart button colours">
          {CART_BUTTON_OPTIONS.map((opt) => {
            const on = cartStyle === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => onChange({ ...value, cart_button: opt.value })}
                className={[
                  "space-y-2 rounded-xl border p-3 text-start transition-all",
                  on
                    ? "border-[var(--color-action)] ring-2 ring-[var(--color-action)]/15"
                    : "border-gray-200 hover:border-gray-300",
                ].join(" ")}
              >
                <span className="block text-xs font-bold text-[var(--color-ceramic)]">{opt.label}</span>
                <span className="block text-[10px] text-[var(--color-slate)]">{opt.hint}</span>
                <span className="grid grid-cols-2 gap-1.5">
                  <CartButtonSample colours={opt.rest} label="Normal" />
                  <CartButtonSample colours={opt.hover} label="Hover" />
                </span>
              </button>
            );
          })}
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
  accent:    "#E6FF00",
  surface:   "#FFFFFF",
  radius:    "0.75rem",
};
