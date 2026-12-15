"use client";

import { useState } from "react";
import {
  ChevronUp, ChevronDown, Eye, EyeOff, Plus, GripVertical, Trash2, ShoppingBag, Pencil
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { ProductSelectorModal } from "@/components/admin/product-selector-modal";
import { SectionContentEditor } from "@/components/admin/section-content-editor";
import { PromoSectionEditor } from "@/components/admin/promo-section-editor";
import { isEmptyPromoSection, type CustomerStory, type PromoContent, type PromoKind } from "@/lib/promo";
import type {
  BrandOverride, CategoryTileOverride, TileShape, FeaturedChipOverride, HeroSlideOverride, HeroVariant, SectionSurface,
} from "@/lib/store-config";
import type { BrandLogoSize, ChipsStyle } from "@/lib/brand-logos";

// ── Types ─────────────────────────────────────────────────────────────────────
// PageSection is intentionally re-declared here rather than imported from
// lib/store-config.ts (pre-existing split, not something this change unifies) — but its
// field *value* types below are imported, so a brand/tile shape can't drift between the
// two independently of that.
export interface PageSection {
  id:           string;
  /** Only on sections added here; their id is just a unique key (lib/promo.ts). */
  type?:        PromoKind;
  label:        string;
  visible:      boolean;
  order:        number;
  product_ids?: string[];
  image_url?:   string;
  show_image_mobile?: boolean;
  brands?:      BrandOverride[];
  logo_size?:   BrandLogoSize;
  tile_shape?:  TileShape;
  tiles?:       CategoryTileOverride[];
  chips?:       FeaturedChipOverride[];
  show_chips_mobile?: boolean;
  chips_style?: ChipsStyle;
  tile_accent_color?: string;
  tile_text_color?: string;
  tile_text_size?:  "sm" | "md" | "lg";
  featured_surface?: SectionSurface;
  tile_sub_labels?:  boolean;
  tile_layout?:      "featured" | "uniform";
  tile_background?:  "white" | "light";
  show_all_tile?:    boolean;
  surface?:     SectionSurface;
  slides?:      HeroSlideOverride[];
  hero_variant?: HeroVariant;
  cards?:       PromoContent[];
  banner?:      PromoContent;
  stories?:     CustomerStory[];
  title_ar?:    string;
  title_en?:    string;
}

// Sections that are pure layout — no product selection needed. "brands" used to be
// here too, but its carousel pulls from the same unfiltered getProductsFiltered() as
// every other product section — the picker works for it exactly the same way. "hero"
// stays here even though it now has an Edit-content button too — "categories" already
// proves a section can have no product picker but still have editable content.
const LAYOUT_ONLY = new Set(["hero", "categories", "newsletter", "trust"]);

// Sections with a Builder-editable image/brands/tiles payload beyond visibility/order.
const HAS_CONTENT_EDITOR = new Set(["featured", "brands", "categories", "hero", "newsletter"]);

// Built-in section icons / colours
const SECTION_META: Record<string, { emoji: string; color: string }> = {
  hero:        { emoji: "🖼️",  color: "bg-blue-50 text-blue-600 border-blue-100" },
  categories:  { emoji: "📂",  color: "bg-violet-50 text-violet-600 border-violet-100" },
  featured:    { emoji: "⭐",  color: "bg-amber-50 text-amber-600 border-amber-100" },
  bestsellers: { emoji: "🏆",  color: "bg-emerald-50 text-emerald-600 border-emerald-100" },
  brands:      { emoji: "🏷️",  color: "bg-slate-50 text-slate-600 border-slate-100" },
  newsletter:  { emoji: "✉️",  color: "bg-pink-50 text-pink-600 border-pink-100" },
  trust:       { emoji: "🛡️",  color: "bg-teal-50 text-teal-600 border-teal-100" },
  flash_deals: { emoji: "⚡",  color: "bg-orange-50 text-orange-600 border-orange-100" },
  apple:       { emoji: "🍎",  color: "bg-gray-50 text-gray-600 border-gray-100" },
  cards:       { emoji: "🪟",  color: "bg-indigo-50 text-indigo-600 border-indigo-100" },
  videos:      { emoji: "🎬",  color: "bg-rose-50 text-rose-600 border-rose-100" },
  banner:      { emoji: "📣",  color: "bg-lime-50 text-lime-600 border-lime-100" },
};

/** What "Add Section" offers. `shape` draws the layout: each entry is one block's width. */
const ADDABLE: { kind: PromoKind; label: string; hint: string; shape: string[] }[] = [
  { kind: "cards",  label: "Two cards",       hint: "Side by side on computers, stacked on phones. Image, text and a button each.", shape: ["w-7", "w-7"] },
  { kind: "videos", label: "Customer videos", hint: "A row of videos or photos from customers, with their words and the product they bought.", shape: ["w-4", "w-4", "w-4"] },
  { kind: "banner", label: "Big banner",      hint: "One wide block, half text and half image. On phones the text goes under the image.", shape: ["w-15"] },
];

const DEFAULT_META = { emoji: "📄", color: "bg-gray-50 text-gray-600 border-gray-100" };

// ── Component ─────────────────────────────────────────────────────────────────
interface SectionManagerProps {
  value:    PageSection[];
  onChange: (sections: PageSection[]) => void;
}

export function SectionManager({ value, onChange }: SectionManagerProps) {
  const [addOpen,      setAddOpen]      = useState(false);
  const [deleteIdx,    setDeleteIdx]    = useState<number | null>(null);
  // Product selector state
  const [selectorIdx,  setSelectorIdx]  = useState<number | null>(null);
  // Content editor state (side image / brands / category tiles)
  const [contentIdx,   setContentIdx]   = useState<number | null>(null);

  // Sorted by order
  const sorted = [...value].sort((a, b) => a.order - b.order);

  const reindex = (list: PageSection[]): PageSection[] =>
    list.map((s, i) => ({ ...s, order: i }));

  // ── Move up / down ────────────────────────────────────────────────────────
  const move = (idx: number, dir: -1 | 1) => {
    const list = [...sorted];
    const target = idx + dir;
    if (target < 0 || target >= list.length) return;
    [list[idx], list[target]] = [list[target], list[idx]];
    onChange(reindex(list));
  };

  // ── Toggle visibility ─────────────────────────────────────────────────────
  const toggleVisible = (idx: number) => {
    const list = sorted.map((s, i) =>
      i === idx ? { ...s, visible: !s.visible } : s
    );
    onChange(reindex(list));
  };

  // ── Add one of the optional sections ──────────────────────────────────────
  // It goes above the newsletter, not below the page's closing sections, and its editor
  // opens at once: an empty section doesn't show on the site.
  const addSection = ({ kind, label }: { kind: PromoKind; label: string }) => {
    const same = sorted.filter((s) => s.type === kind).length;
    const newSection: PageSection = {
      id:      `${kind}-${crypto.randomUUID().slice(0, 8)}`,
      type:    kind,
      label:   same === 0 ? label : `${label} ${same + 1}`,
      visible: true,
      order:   0, // set by reindex
    };
    const newsletterAt = sorted.findIndex((s) => s.id === "newsletter");
    const at = newsletterAt === -1 ? sorted.length : newsletterAt;
    onChange(reindex([...sorted.slice(0, at), newSection, ...sorted.slice(at)]));
    setAddOpen(false);
    setContentIdx(at);
  };

  // ── Update product_ids for a section ─────────────────────────────────────
  const updateProductIds = (idx: number, ids: string[]) => {
    const list = sorted.map((s, i) =>
      i === idx ? { ...s, product_ids: ids } : s
    );
    onChange(reindex(list));
  };

  // ── Update image_url / brands / tile_shape / tiles for a section ─────────
  const updateContent = (idx: number, patch: Partial<PageSection>) => {
    const list = sorted.map((s, i) =>
      i === idx ? { ...s, ...patch } : s
    );
    onChange(reindex(list));
  };

  // ── Remove ────────────────────────────────────────────────────────────────
  const removeSection = (idx: number) => {
    const list = sorted.filter((_, i) => i !== idx);
    onChange(reindex(list));
    setDeleteIdx(null);
  };

  const visibleCount = sorted.filter((s) => s.visible).length;

  return (
    <div className="space-y-4">
      {/* Stats row */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3 text-xs text-[var(--color-slate)]">
          <span>{sorted.length} sections</span>
          <span>·</span>
          <span className="text-emerald-600 font-semibold">{visibleCount} visible</span>
          <span>·</span>
          <span className="text-gray-400">{sorted.length - visibleCount} hidden</span>
        </div>
        <Button onClick={() => setAddOpen(true)}
          variant="outline" size="sm"
          className="h-8 px-3 text-xs border-dashed border-gray-200 text-[var(--color-slate)] hover:text-[var(--color-ceramic)]">
          <Plus className="h-3.5 w-3.5 mr-1" /> Add Section
        </Button>
      </div>

      {/* Section list */}
      <div className="space-y-2">
        {sorted.map((section, idx) => {
          const meta = SECTION_META[section.type ?? section.id] ?? DEFAULT_META;
          const isFirst = idx === 0;
          const isLast  = idx === sorted.length - 1;

          return (
            <div key={section.id}
              className={[
                "group flex items-center gap-3 rounded-xl border p-3 transition-all",
                section.visible
                  ? "bg-white border-gray-100 shadow-sm"
                  : "bg-[var(--color-obsidian)] border-gray-100 opacity-60",
              ].join(" ")}>

              {/* Drag handle (visual only) */}
              <GripVertical className="h-4 w-4 text-gray-200 shrink-0 cursor-grab" />

              {/* Order badge */}
              <span className="text-[10px] font-bold text-gray-300 w-4 text-center shrink-0">
                {idx + 1}
              </span>

              {/* Icon */}
              <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border text-base ${meta.color}`}>
                {meta.emoji}
              </div>

              {/* Info */}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-[var(--color-ceramic)] leading-tight">
                  {section.label}
                </p>
                <div className="flex items-center gap-2 mt-0.5">
                  <p className="text-[10px] font-mono text-[var(--color-slate)]">
                    id: {section.id}
                  </p>
                  {/* Product count pill — only for product sections */}
                  {!section.type && !LAYOUT_ONLY.has(section.id) && (section.product_ids?.length ?? 0) > 0 && (
                    <span className="text-[10px] font-semibold text-[var(--color-action)]">
                      · {section.product_ids!.length} product{section.product_ids!.length !== 1 ? "s" : ""}
                    </span>
                  )}
                  {/* Category icons and names live on the Categories screen, not here —
                      this section sets the tiles' frames, photos and backgrounds. */}
                  {section.id === "categories" && (
                    <span className="text-[10px] text-gray-300">
                      · icons &amp; names: Categories
                    </span>
                  )}
                  {isEmptyPromoSection(section) && (
                    <span className="text-[10px] font-semibold text-amber-700">
                      · empty, so it isn&apos;t on the site yet
                    </span>
                  )}
                </div>
              </div>

              {/* Edit content button — image / brands / tiles, for sections that have any */}
              {(section.type || HAS_CONTENT_EDITOR.has(section.id)) && (
                <button
                  onClick={() => setContentIdx(idx)}
                  className="shrink-0 flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-[10px] font-semibold text-[var(--color-slate)] transition-all hover:border-[var(--color-action)] hover:text-[var(--color-action)]"
                  title="Edit this section's content and style">
                  <Pencil className="h-3 w-3" />
                  Edit content
                </button>
              )}

              {/* Product selector button — only for product-based sections */}
              {!section.type && !LAYOUT_ONLY.has(section.id) && (
                <button
                  onClick={() => setSelectorIdx(idx)}
                  className={[
                    "shrink-0 flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[10px] font-semibold transition-all",
                    (section.product_ids?.length ?? 0) > 0
                      ? "border-[var(--color-action)] bg-[var(--color-action-soft)] text-[var(--color-action)]"
                      : "border-gray-200 bg-white text-[var(--color-slate)] hover:border-[var(--color-action)] hover:text-[var(--color-action)]",
                  ].join(" ")}
                  title="Select products for this section">
                  <ShoppingBag className="h-3 w-3" />
                  {(section.product_ids?.length ?? 0) > 0
                    ? `${section.product_ids!.length} Products`
                    : "Pick Products"}
                </button>
              )}

              {/* Visibility badge */}
              <Badge className={[
                "shrink-0 text-[10px] px-2 py-0.5 border",
                section.visible
                  ? "bg-emerald-50 text-emerald-600 border-emerald-100 hover:bg-emerald-50"
                  : "bg-gray-50 text-gray-400 border-gray-100 hover:bg-gray-50",
              ].join(" ")}>
                {section.visible ? "Visible" : "Hidden"}
              </Badge>

              {/* Controls */}
              <div className="flex items-center gap-1 shrink-0">
                {/* Move up */}
                <button
                  onClick={() => move(idx, -1)}
                  disabled={isFirst}
                  className="rounded-lg p-1.5 hover:bg-gray-100 transition-colors text-[var(--color-slate)] hover:text-[var(--color-ceramic)] disabled:opacity-20 disabled:cursor-not-allowed">
                  <ChevronUp className="h-3.5 w-3.5" />
                </button>
                {/* Move down */}
                <button
                  onClick={() => move(idx, 1)}
                  disabled={isLast}
                  className="rounded-lg p-1.5 hover:bg-gray-100 transition-colors text-[var(--color-slate)] hover:text-[var(--color-ceramic)] disabled:opacity-20 disabled:cursor-not-allowed">
                  <ChevronDown className="h-3.5 w-3.5" />
                </button>
                {/* Toggle visibility */}
                <button
                  onClick={() => toggleVisible(idx)}
                  className={[
                    "rounded-lg p-1.5 transition-colors",
                    section.visible
                      ? "hover:bg-amber-50 text-emerald-500 hover:text-amber-500"
                      : "hover:bg-emerald-50 text-gray-300 hover:text-emerald-500",
                  ].join(" ")}
                  title={section.visible ? "Hide section" : "Show section"}>
                  {section.visible
                    ? <Eye className="h-3.5 w-3.5" />
                    : <EyeOff className="h-3.5 w-3.5" />}
                </button>
                {/* Delete (only added sections; the built-in ones can be hidden) */}
                {(section.type || !SECTION_META[section.id]) && (
                  <button
                    onClick={() => setDeleteIdx(idx)}
                    title="Delete section"
                    aria-label={`Delete ${section.label}`}
                    className="rounded-lg p-1.5 hover:bg-red-50 transition-colors text-gray-400 hover:text-red-500">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Legend */}
      <div className="flex items-center gap-4 pt-1">
        <div className="flex items-center gap-1.5 text-[10px] text-[var(--color-slate)]">
          <ChevronUp className="h-3 w-3" /><ChevronDown className="h-3 w-3" />
          Reorder
        </div>
        <div className="flex items-center gap-1.5 text-[10px] text-[var(--color-slate)]">
          <Eye className="h-3 w-3" /> Show / Hide
        </div>
        <div className="flex items-center gap-1.5 text-[10px] text-[var(--color-slate)]">
          <GripVertical className="h-3 w-3" /> Drag handle (coming soon)
        </div>
      </div>

      {/* ── Add Section Dialog ── */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-sm rounded-2xl border-gray-100 p-6 gap-0">
          <div className="space-y-4">
            <div>
              <h3 className="text-base font-bold text-[var(--color-ceramic)]">Add a section</h3>
              <p className="text-xs text-[var(--color-slate)] mt-0.5">
                You can add the same kind more than once, then move, hide or delete it.
              </p>
            </div>
            <div className="space-y-2">
              {ADDABLE.map((option) => (
                <button
                  key={option.kind}
                  type="button"
                  onClick={() => addSection(option)}
                  className="flex w-full items-center gap-3 rounded-xl border border-gray-200 p-3 text-start transition-colors hover:border-[var(--color-action)]"
                >
                  <span className="flex h-12 w-18 shrink-0 items-center justify-center gap-1 rounded-lg bg-[var(--color-obsidian)]" aria-hidden>
                    {option.shape.map((width, i) => (
                      <span key={i} className={`h-8 rounded border border-gray-300 bg-white ${width}`} />
                    ))}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-[var(--color-ceramic)]">{option.label}</span>
                    <span className="block text-[11px] leading-snug text-[var(--color-slate)]">{option.hint}</span>
                  </span>
                </button>
              ))}
            </div>
            <Button variant="outline" onClick={() => setAddOpen(false)} className="h-9 w-full border-gray-100 text-sm">
              Cancel
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* ── Product Selector Modal ── */}
      {selectorIdx !== null && (
        <ProductSelectorModal
          open={selectorIdx !== null}
          onClose={() => setSelectorIdx(null)}
          sectionLabel={sorted[selectorIdx]?.label ?? ""}
          initialSelected={sorted[selectorIdx]?.product_ids ?? []}
          onConfirm={(ids) => {
            updateProductIds(selectorIdx, ids);
            setSelectorIdx(null);
          }}
        />
      )}

      {/* ── Content Editor (image / brands / tiles) ── */}
      {contentIdx !== null && sorted[contentIdx]?.type && (
        <PromoSectionEditor
          section={sorted[contentIdx]}
          onClose={() => setContentIdx(null)}
          onConfirm={(patch) => updateContent(contentIdx, patch)}
        />
      )}
      {contentIdx !== null && sorted[contentIdx] && !sorted[contentIdx].type && (
        <SectionContentEditor
          open={contentIdx !== null}
          onClose={() => setContentIdx(null)}
          section={sorted[contentIdx]}
          onConfirm={(patch) => updateContent(contentIdx, patch)}
        />
      )}

      {/* ── Delete Confirm Dialog ── */}
      <Dialog open={deleteIdx !== null} onOpenChange={() => setDeleteIdx(null)}>
        <DialogContent className="max-w-sm rounded-2xl border-gray-100 p-6 gap-0">
          <div className="space-y-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50">
              <Trash2 className="h-5 w-5 text-red-500" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[var(--color-ceramic)]">Remove Section?</h3>
              <p className="text-sm text-[var(--color-slate)] mt-1">
                This will remove{" "}
                <strong>{deleteIdx !== null ? sorted[deleteIdx]?.label : ""}</strong>{" "}
                with its texts and images. To keep them for later, hide it with the eye
                instead.
              </p>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setDeleteIdx(null)}
                className="flex-1 h-9 border-gray-100 text-sm">Cancel</Button>
              <Button onClick={() => deleteIdx !== null && removeSection(deleteIdx)}
                className="flex-1 h-9 bg-red-500 hover:bg-red-600 text-white text-sm">
                Remove
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
