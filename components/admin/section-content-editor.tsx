"use client";

import { useState, useEffect, useRef } from "react";
import { X, Upload, Loader2, ImageIcon, Plus, Trash2 } from "lucide-react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { toSquareWebp, toCutoutWebp, toBannerWebp } from "@/lib/image-client";
import { isRenderableImage } from "@/lib/images";
import { uploadAdminImage } from "@/lib/admin-upload";
import type { PageSection } from "@/components/admin/section-manager";
import type {
  BrandOverride, CategoryTileOverride, TileFrame, FeaturedChipOverride,
  HeroSlideOverride, HeroSlideLayout, HeroDesktopAspectRatio, HeroMobileAspectRatio,
  HeroVariant, HeroStandardBg, HeroNeonBg, TileLayout, TileBackground,
} from "@/lib/store-config";
// Runtime helpers come from the client-safe module: lib/store-config.ts holds a
// "use cache" function and cannot be bundled into this client component.
import { nearestSurface, type SectionSurface } from "@/lib/surfaces";
import { HERO_TEXT_LIMITS } from "@/lib/hero";
import { BrandLogoTile } from "@/components/home/brand-row";
import {
  DEFAULT_BRAND_LOGO_SIZE, LOGO_ZOOM, type BrandLogoSize, type ChipsStyle,
} from "@/lib/brand-logos";

interface AdminCategory {
  id: string;
  name: string;
  slug: string;
  parent_id: string | null;
  is_visible: boolean;
  in_carousel: boolean;
}

interface SectionContentEditorProps {
  open:      boolean;
  onClose:   () => void;
  section:   PageSection;
  onConfirm: (patch: Partial<PageSection>) => void;
}

const DESKTOP_RATIO_OPTIONS: { value: HeroDesktopAspectRatio; label: string; hint: string }[] = [
  { value: "wide-banner",     label: "Wide",    hint: "21:9" },
  { value: "standard-cinema", label: "Cinema",  hint: "16:9" },
  { value: "compact-strip",   label: "Compact", hint: "3:1" },
];
const MOBILE_RATIO_OPTIONS: { value: HeroMobileAspectRatio; label: string; hint: string }[] = [
  { value: "square",   label: "Square",   hint: "1:1" },
  { value: "portrait", label: "Portrait", hint: "4:5" },
  { value: "compact",  label: "Compact",  hint: "3:2" },
];
const LAYOUT_OPTIONS: { value: HeroSlideLayout; label: string; hint: string }[] = [
  { value: "split", label: "Text + image", hint: "Text beside the image" },
  { value: "full",  label: "Full image",   hint: "Banner, no headline" },
];
/** What each layout does with the fields below it — shown under the layout picker,
    because "split" quietly ignores the desktop image's shape and uses the mobile image. */
const LAYOUT_HELP: Record<HeroSlideLayout, string> = {
  split:
    "This slide's text and button, with the image beside them. " +
    "It uses the mobile image (or the desktop one if that's empty) on every screen, in the mobile shape. " +
    "A product cut-out on a transparent background looks best.",
  full:
    "The image fills the hero on its own, with no headline. Desktop image on wide screens, " +
    "mobile image on phones. Put any words inside the image itself.",
};

/** The hero's style and, per style, a slide's background (components/home/hero-slider.tsx).
    Sample colours are the hex values of the tokens in app/globals.css. */
const HERO_VARIANT_OPTIONS: { value: HeroVariant; label: string; hint: string }[] = [
  { value: "standard", label: "Standard",    hint: "Everyday campaigns and product promotions. Recommended default" },
  { value: "neon",     label: "Signal Neon", hint: "Bold campaigns. Nothing else neon on the first screen" },
];
const HERO_VARIANT_SAMPLE: Record<HeroVariant, Sample> = {
  standard: { bg: "#F5F5F6", fg: "#121416", button: "#121416" },
  neon:     { bg: "#C1F11D", fg: "#121416", button: "#121416" },
};
const STANDARD_BG_OPTIONS: { value: HeroStandardBg; label: string; hint: string; sample: string }[] = [
  { value: "white", label: "White",      hint: "Thin grey border", sample: "#FFFFFF" },
  { value: "light", label: "Light grey", hint: "Default",          sample: "#F5F5F6" },
];
const NEON_BG_OPTIONS: { value: HeroNeonBg; label: string; hint: string; sample: string }[] = [
  { value: "signal", label: "Signal Neon", hint: "Default",     sample: "#C1F11D" },
  { value: "volt",   label: "Volt",        hint: "Bright yellow", sample: "#E6FF00" },
  { value: "soft",   label: "Soft lime",   hint: "Pale, calmer",  sample: "#E3F77E" },
];

/** Brand-logo rows (components/home/brand-row.tsx). */
const LOGO_SIZE_OPTIONS: { value: BrandLogoSize; label: string; hint: string }[] = [
  { value: "sm", label: "Small",       hint: "Compact" },
  { value: "md", label: "Medium",      hint: "Default" },
  { value: "lg", label: "Large",       hint: "Stands out" },
  { value: "xl", label: "Extra large", hint: "Few brands" },
];

/** The row above the deals (PageSection.chips_style). */
const CHIPS_STYLE_OPTIONS: { value: ChipsStyle; label: string; hint: string }[] = [
  { value: "icons",  label: "Icons",       hint: "Icon + name" },
  { value: "names",  label: "Names only",  hint: "No icons" },
  { value: "brands", label: "Brand logos", hint: "From Top Brands" },
  { value: "hidden", label: "Hidden",      hint: "No row at all" },
];

/** A category tile's frame on the home page (components/home/category-tiles.tsx). */
const FRAME_OPTIONS: { value: TileFrame; label: string; hint: string }[] = [
  { value: "square",   label: "Square",    hint: "One cell" },
  { value: "rect",     label: "Rectangle", hint: "Two cells wide" },
  { value: "circle",   label: "Circle",    hint: "Round photo" },
  { value: "featured", label: "Featured",  hint: "Big card + badge" },
];

/** The category grid's overall layout (PageSection.tile_layout). */
const TILE_LAYOUT_OPTIONS: { value: TileLayout; label: string; hint: string }[] = [
  { value: "uniform",  label: "All tiles the same",   hint: "Equal squares. Default" },
  { value: "featured", label: "With a featured tile", hint: "One big card stands out" },
];

/** The ordinary tiles' background (PageSection.tile_background). */
const TILE_BG_OPTIONS: { value: TileBackground; label: string; hint: string; sample: string }[] = [
  { value: "white", label: "White",      hint: "Thin grey border. Default", sample: "#FFFFFF" },
  { value: "light", label: "Light grey", hint: "For cut-out photos",        sample: "#F5F5F6" },
];

/* ── Backgrounds: named choices only, never a free colour (brand rule, 2026-12-14) ── */

interface Sample { bg: string; fg: string; button: string }

/** Sample colours for the pickers below — the same hex values as the tokens in
    app/globals.css (graphite #121416, light grey #F5F5F6, neon #C1F11D). */
export const SURFACE_SAMPLE: Record<SectionSurface, Sample> = {
  graphite: { bg: "#121416", fg: "#FFFFFF", button: "#C1F11D" },
  light:    { bg: "#F5F5F6", fg: "#121416", button: "#121416" },
  lime:     { bg: "#C1F11D", fg: "#121416", button: "#121416" },
};

export const LIME_NOTICE = "Two neon blocks on one page weaken both. Use for a short campaign.";
const HERO_NEON_NOTICE =
  "The hero is now the page's neon block. Keep the category tiles and the newsletter on Graphite or light grey.";

const NEWSLETTER_SURFACES: { value: SectionSurface; label: string; hint: string }[] = [
  { value: "graphite", label: "Graphite",   hint: "Recommended. The page's dark brand moment" },
  { value: "light",    label: "Light grey", hint: "Quiet, for a calm page" },
  { value: "lime",     label: "Neon",       hint: "Campaigns only. Not with the Signal Neon hero" },
];

const FEATURED_SURFACES: { value: SectionSurface; label: string; hint: string }[] = [
  { value: "graphite", label: "Graphite",   hint: "Recommended. The product pops, next to either hero style" },
  { value: "light",    label: "Light grey", hint: "Same as the other tiles, only bigger" },
  { value: "lime",     label: "Neon",       hint: "Campaigns only. Not with the Signal Neon hero" },
];

/** One tile's background. "Default" = unset: the featured background for a featured
    tile, the section's tile background for the rest. */
const TILE_SURFACES: { value: SectionSurface | undefined; label: string }[] = [
  { value: undefined,  label: "Default" },
  { value: "graphite", label: "Graphite" },
  { value: "light",    label: "Light grey" },
  { value: "lime",     label: "Neon" },
];

/** Two or three large choices with a sample of each background, for a whole section.
    `notice` is a caution shown under them. */
export function SurfacePicker<T extends string>({
  options,
  samples,
  value,
  onChange,
  label,
  notice,
}: {
  options: { value: T; label: string; hint: string }[];
  samples: Record<T, Sample>;
  value: T;
  onChange: (v: T) => void;
  label: string;
  notice?: string;
}) {
  return (
    <div className="space-y-2">
      <div
        role="radiogroup"
        aria-label={label}
        className={`grid gap-1.5 ${options.length === 2 ? "grid-cols-2" : "grid-cols-3"}`}
      >
        {options.map((opt) => {
          const on = value === opt.value;
          const sample = samples[opt.value];
          return (
            <button
              key={opt.value}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onChange(opt.value)}
              className={[
                "rounded-xl border p-1.5 text-start transition-all",
                on
                  ? "border-[var(--color-action)] ring-1 ring-[var(--color-action)]"
                  : "border-gray-200 hover:border-gray-300",
              ].join(" ")}
            >
              <span
                className="flex h-12 flex-col items-center justify-center gap-1 rounded-lg ring-1 ring-inset ring-black/5"
                style={{ backgroundColor: sample.bg, color: sample.fg }}
                aria-hidden
              >
                <span className="text-[11px] font-extrabold leading-none">Aa</span>
                <span
                  className="h-1.5 w-8 rounded-full"
                  style={{ backgroundColor: sample.button }}
                />
              </span>
              <span className="mt-1.5 block text-[11px] font-semibold text-[var(--color-ceramic)]">{opt.label}</span>
              <span className="block text-[10px] leading-snug text-[var(--color-slate)]">{opt.hint}</span>
            </button>
          );
        })}
      </div>
      {notice && (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-[11px] text-amber-800">{notice}</p>
      )}
    </div>
  );
}

/** An on/off setting with a line explaining both states. */
function ToggleRow({ checked, onChange, label, hint }: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  hint: string;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-gray-100 p-2.5">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 h-4 w-4 accent-[var(--color-action)]"
      />
      <span>
        <span className="block text-xs font-semibold text-[var(--color-ceramic)]">{label}</span>
        <span className="block text-[10px] leading-snug text-[var(--color-slate)]">{hint}</span>
      </span>
    </label>
  );
}

/** Compact segmented control for the hero slide's layout, background and two aspect-ratio
    choices — small enough to sit inside an already-busy slide row. `sample` is an
    optional colour swatch. */
export function ChoicePicker<T extends string>({
  options,
  value,
  defaultValue,
  onChange,
}: {
  options: { value: T; label: string; hint: string; sample?: string }[];
  value: T | undefined;
  defaultValue: T;
  onChange: (v: T) => void;
}) {
  const active = value ?? defaultValue;
  return (
    <div className="flex gap-1">
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          onClick={() => onChange(opt.value)}
          aria-pressed={active === opt.value}
          className={[
            "flex-1 rounded-lg border px-1.5 py-1 text-center transition-all",
            active === opt.value
              ? "border-[var(--color-action)] bg-[var(--color-action-soft)] text-[var(--color-action)]"
              : "border-gray-200 text-[var(--color-slate)] hover:border-gray-300",
          ].join(" ")}
          title={opt.hint}
        >
          {opt.sample && (
            <span
              className="mb-1 block h-5 rounded ring-1 ring-inset ring-black/10"
              style={{ backgroundColor: opt.sample }}
              aria-hidden
            />
          )}
          <span className="block text-[10px] font-semibold leading-tight">{opt.label}</span>
          <span className="block text-[9px] leading-tight opacity-70">{opt.hint}</span>
        </button>
      ))}
    </div>
  );
}

/** One logo's zoom, next to its tile exactly as the home page draws it. */
function LogoZoom({ brand, size, onChange }: {
  brand: BrandOverride;
  size: BrandLogoSize;
  /** undefined ⇒ back to 100%. */
  onChange: (zoom: number | undefined) => void;
}) {
  const zoom = brand.logo_scale ?? LOGO_ZOOM.initial;
  return (
    <div className="flex items-center gap-3">
      <BrandLogoTile brand={brand} size={size} />
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-[var(--color-ceramic)]">Zoom this logo: {zoom}%</span>
          {zoom !== LOGO_ZOOM.initial && (
            <button
              type="button"
              onClick={() => onChange(undefined)}
              className="text-[10px] text-[var(--color-slate)] transition-colors hover:text-red-500"
            >
              Reset
            </button>
          )}
        </div>
        <input
          type="range"
          aria-label={`Zoom ${brand.name.trim() || "logo"}`}
          min={LOGO_ZOOM.min}
          max={LOGO_ZOOM.max}
          step={LOGO_ZOOM.step}
          value={zoom}
          onChange={(e) => onChange(Number(e.target.value))}
          className="w-full accent-[var(--color-action)]"
        />
        <p className="text-[10px] leading-snug text-[var(--color-slate)]">
          This is its real size on the home page. Zoom in when the picture has blank space around the logo.
        </p>
      </div>
    </div>
  );
}

type HeroTextField = keyof typeof HERO_TEXT_LIMITS;

/** One text in both languages, side by side, each with a live character count. */
export function TextPair({ label, max, ar, en, onChange, multiline = false }: {
  label: string;
  max: number;
  ar: string | undefined;
  en: string | undefined;
  onChange: (lang: "ar" | "en", value: string) => void;
  multiline?: boolean;
}) {
  const Field = multiline ? Textarea : Input;
  return (
    <div className="grid grid-cols-2 gap-2">
      {(["ar", "en"] as const).map((lang) => {
        const text = (lang === "ar" ? ar : en) ?? "";
        return (
          <label key={lang} className="block min-w-0 space-y-1">
            <span className="flex items-baseline justify-between gap-1 text-[10px]">
              <span className="font-semibold text-[var(--color-ceramic)]">
                {label} ({lang === "ar" ? "Arabic" : "English"})
              </span>
              <span
                className={`shrink-0 tabular-nums ${text.length >= max ? "font-semibold text-amber-700" : "text-[var(--color-slate)]"}`}
              >
                {text.length}/{max}
              </span>
            </span>
            <Field
              dir={lang === "ar" ? "rtl" : "ltr"}
              lang={lang}
              value={text}
              maxLength={max}
              onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange(lang, e.target.value)}
              className="border-gray-100 text-xs md:text-xs"
            />
          </label>
        );
      })}
    </div>
  );
}

/** One hero text in both languages. */
function HeroTextPair({
  field,
  label,
  slide,
  onChange,
}: {
  field: HeroTextField;
  label: string;
  slide: HeroSlideOverride;
  onChange: (patch: Partial<HeroSlideOverride>) => void;
}) {
  return (
    <TextPair
      label={label}
      max={HERO_TEXT_LIMITS[field]}
      ar={slide[`${field}_ar`]}
      en={slide[`${field}_en`]}
      onChange={(lang, v) => onChange({ [`${field}_${lang}`]: v })}
      multiline={field === "description"}
    />
  );
}

/** The same rule as the API's: a link to a page of this site, such as "/products". */
export function isInternalPath(href: string | undefined): boolean {
  return /^\/(?!\/)/.test(href?.trim() ?? "");
}

/** Shown under a link field once it holds something the save would reject. */
export function LinkError({ href }: { href: string | undefined }) {
  if (!href?.trim() || isInternalPath(href)) return null;
  return <p className="text-[10px] text-red-600">Start the link with /, for example /products. The save fails otherwise.</p>;
}

/**
 * Every admin-supplied image in this dialog goes through the exact same guard the
 * homepage uses to decide whether to render it (isRenderableImage(), lib/images.ts).
 * That is deliberate, not redundant: next/image throws — with no error boundary
 * catching it — for a host outside its allowlist, and that has already taken the
 * storefront down once (see lib/images.ts's own history note). Blocking a bad URL
 * *here* is what stops it from ever reaching Supabase in the first place; the API
 * route and the homepage component both re-check it independently as well, because
 * cowork writes straight to the DB and skips this dialog entirely.
 */
export function ImageField({
  label,
  value,
  onChange,
  slugHint,
  uploadMode = "square",
  resetLabel = "Reset to default",
}: {
  label: string;
  value: string | undefined;
  onChange: (url: string) => void;
  slugHint: string;
  /** "square" (default): white-background square crop, for logos/tile-photos/chip
      icons shown at a fixed frame. "banner": keeps the source's own aspect ratio, for
      the Hero slider's full-bleed images — squaring one of those would bake white
      letterbox bars into the file that then get cropped into, not trimmed away. */
  uploadMode?: "square" | "cutout" | "banner";
  /** The button that clears the image. "Remove" where no default image takes its place. */
  resetLabel?: string;
}) {
  const [uploading, setUploading] = useState(false);
  const [error, setError]         = useState("");
  const [urlDraft, setUrlDraft]   = useState(value ?? "");
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => setUrlDraft(value ?? ""), [value]);

  async function handleFile(file: File) {
    setUploading(true);
    setError("");
    try {
      const toWebp = { square: toSquareWebp, cutout: toCutoutWebp, banner: toBannerWebp }[uploadMode];
      onChange(await uploadAdminImage(await toWebp(file), slugHint));
    } catch (e) {
      // fetch() itself fails with a TypeError whose text means nothing to the owner.
      setError(e instanceof Error && !(e instanceof TypeError) && e.message
        ? e.message
        : "Upload failed — check your connection and try again.");
    } finally {
      setUploading(false);
    }
  }

  function commitUrl() {
    const trimmed = urlDraft.trim();
    if (!trimmed) {
      setError("");
      onChange("");
      return;
    }
    if (!isRenderableImage(trimmed)) {
      setError("Only an uploaded image or an images.unsplash.com URL is allowed.");
      return;
    }
    setError("");
    onChange(trimmed);
  }

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <label className="text-xs font-semibold text-[var(--color-ceramic)]">{label}</label>
        {!!value && (
          <button
            type="button"
            onClick={() => { onChange(""); setUrlDraft(""); setError(""); }}
            className="text-[10px] text-[var(--color-slate)] hover:text-red-500 transition-colors"
          >
            {resetLabel}
          </button>
        )}
      </div>
      <div className="flex items-center gap-3">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-gray-100 bg-[var(--color-obsidian)]">
          {value && isRenderableImage(value) ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={value} alt="" className="h-full w-full object-cover" />
          ) : (
            <ImageIcon className="h-5 w-5 text-gray-300" />
          )}
        </div>
        <div className="flex-1 min-w-0 space-y-1.5">
          <Input
            value={urlDraft}
            onChange={(e) => setUrlDraft(e.target.value)}
            onBlur={commitUrl}
            onKeyDown={(e) => e.key === "Enter" && commitUrl()}
            placeholder="Paste an image URL…"
            className="h-8 text-xs border-gray-100"
          />
          <div className="flex items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFile(f);
                e.target.value = "";
              }}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={uploading}
              onClick={() => fileRef.current?.click()}
              className="h-7 px-2.5 text-[11px] border-gray-200"
            >
              {uploading ? <Loader2 className="mr-1 h-3 w-3 animate-spin" /> : <Upload className="mr-1 h-3 w-3" />}
              {uploading ? "Uploading…" : "Upload"}
            </Button>
            {error && <span className="text-[10px] text-red-500">{error}</span>}
          </div>
        </div>
      </div>
    </div>
  );
}

export function SectionContentEditor({ open, onClose, section, onConfirm }: SectionContentEditorProps) {
  const [imageUrl,  setImageUrl]  = useState(section.image_url ?? "");
  // Two separate switches: hiding the image on phones never hides the chips, or the reverse.
  const [imageMobile, setImageMobile] = useState<boolean>(section.show_image_mobile !== false);
  const [chipsMobile, setChipsMobile] = useState<boolean>(section.show_chips_mobile !== false);
  const [brands,    setBrands]    = useState<BrandOverride[]>(section.brands ?? []);
  const [logoSize,  setLogoSize]  = useState<BrandLogoSize>(section.logo_size ?? DEFAULT_BRAND_LOGO_SIZE);
  const [chipsStyle, setChipsStyle] = useState<ChipsStyle>(section.chips_style ?? "icons");
  // A tile's old free colour (`bg_color`) shows as its nearest named background;
  // nothing is written back until Apply + the Builder's Save.
  const [tiles,     setTiles]     = useState<CategoryTileOverride[]>(() =>
    (section.tiles ?? []).map((t) => ({ ...t, surface: t.surface ?? nearestSurface(t.bg_color) })),
  );
  const [chips,     setChips]     = useState<FeaturedChipOverride[]>(section.chips ?? []);
  const [slides,    setSlides]    = useState<HeroSlideOverride[]>(section.slides ?? []);
  const [heroVariant, setHeroVariant] = useState<HeroVariant>(section.hero_variant ?? "standard");
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  // Section backgrounds (newsletter card, featured tile) and the tiles' sub-line switch.
  const [surface, setSurface] = useState<SectionSurface>(section.surface ?? "graphite");
  const [featuredSurface, setFeaturedSurface] = useState<SectionSurface>(section.featured_surface ?? "graphite");
  const [subLabels, setSubLabels] = useState<boolean>(section.tile_sub_labels === true);
  const [tileLayout, setTileLayout] = useState<TileLayout>(section.tile_layout ?? "uniform");
  const [tileBackground, setTileBackground] = useState<TileBackground>(section.tile_background ?? "white");
  const [showAllTile, setShowAllTile] = useState<boolean>(section.show_all_tile !== false);
  const uniform = tileLayout === "uniform";

  // No reset-on-open effect needed: the parent (section-manager.tsx) only renders this
  // component while contentIdx !== null, so every open is a genuine fresh mount and the
  // useState initializers above already pick up the current section. An effect keyed on
  // `section` would actually be worse here, not just redundant — `sorted` is rebuilt with
  // new object references on every SectionManager render, so it would re-fire and wipe
  // out in-progress edits any time the parent re-rendered for an unrelated reason while
  // this dialog was open.

  useEffect(() => {
    if (!open || section.id !== "categories") return;
    fetch("/api/admin/categories")
      .then((r) => r.json())
      .then((data) => setCategories(Array.isArray(data) ? data : []))
      .catch(() => setCategories([]));
  }, [open, section.id]);

  function updateBrand(i: number, patch: Partial<BrandOverride>) {
    setBrands((prev) => prev.map((b, idx) => (idx === i ? { ...b, ...patch } : b)));
  }
  function removeBrand(i: number) {
    setBrands((prev) => prev.filter((_, idx) => idx !== i));
  }

  function updateTile(i: number, patch: Partial<CategoryTileOverride>) {
    setTiles((prev) => prev.map((t, idx) => (idx === i ? { ...t, ...patch } : t)));
  }
  function removeTile(i: number) {
    setTiles((prev) => prev.filter((_, idx) => idx !== i));
  }

  function updateChip(i: number, patch: Partial<FeaturedChipOverride>) {
    setChips((prev) => prev.map((c, idx) => (idx === i ? { ...c, ...patch } : c)));
  }
  function removeChip(i: number) {
    setChips((prev) => prev.filter((_, idx) => idx !== i));
  }

  function updateSlide(i: number, patch: Partial<HeroSlideOverride>) {
    setSlides((prev) => prev.map((s, idx) => (idx === i ? { ...s, ...patch } : s)));
  }
  function removeSlide(i: number) {
    setSlides((prev) => prev.filter((_, idx) => idx !== i));
  }

  function handleConfirm() {
    const patch: Partial<PageSection> = {};
    if (section.id === "featured" || section.id === "brands") {
      patch.image_url = imageUrl;
      patch.show_image_mobile = imageMobile;
      patch.logo_size = logoSize;
    }
    if (section.id === "brands") {
      patch.brands = brands.filter((b) => b.name.trim());
    }
    if (section.id === "categories") {
      // Each tile's frame is written out explicitly, so moving a tile to the top later
      // doesn't silently turn it into the featured card. The old free-colour fields
      // (a tile's accent_color / bg_color, the section's tile_shape / tile_accent_color /
      // tile_text_*) are not read any more and are dropped here: `undefined` keys vanish
      // when the Builder serialises the config.
      patch.tiles = tiles
        .filter((t) => t.category_slug)
        .map((t, i) => ({
          category_slug: t.category_slug,
          label:         t.label,
          sublabel:      t.sublabel,
          image_url:     t.image_url,
          frame:         t.frame ?? (i === 0 ? "featured" : "square"),
          ...(t.surface ? { surface: t.surface } : {}),
        }));
      patch.featured_surface  = featuredSurface;
      patch.tile_sub_labels   = subLabels;
      // Tiles keep their own frame and background in "uniform" too, so switching back
      // restores the grid exactly as it was.
      patch.tile_layout       = tileLayout;
      patch.tile_background   = tileBackground;
      patch.show_all_tile     = showAllTile;
      patch.tile_shape        = undefined;
      patch.tile_accent_color = undefined;
      patch.tile_text_color   = undefined;
      patch.tile_text_size    = undefined;
    }
    if (section.id === "newsletter") {
      patch.surface = surface;
    }
    if (section.id === "featured") {
      patch.show_chips_mobile = chipsMobile;
      // The owner's own chips are kept whatever the style, so switching back restores them.
      patch.chips_style = chipsStyle;
      patch.chips = chips.filter((c) => c.label?.trim() || c.image_url || c.href?.trim());
    }
    if (section.id === "hero") {
      // An empty text or link is left out, not saved as "": the site's copy takes over,
      // and the API rejects an empty link. Both backgrounds are kept whatever the style.
      const orUnset = (v: string | undefined) => v?.trim() || undefined;
      patch.slides = slides
        .filter((s) => s.desktop_image_url?.trim())
        .map((s) => ({
          ...s,
          href:           orUnset(s.href),
          eyebrow_ar:     orUnset(s.eyebrow_ar),
          eyebrow_en:     orUnset(s.eyebrow_en),
          heading_ar:     orUnset(s.heading_ar),
          heading_en:     orUnset(s.heading_en),
          description_ar: orUnset(s.description_ar),
          description_en: orUnset(s.description_en),
          cta_label_ar:   orUnset(s.cta_label_ar),
          cta_label_en:   orUnset(s.cta_label_en),
          cta_href:       orUnset(s.cta_href),
        }));
      patch.hero_variant = heroVariant;
    }
    onConfirm(patch);
    onClose();
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      {/* The hero's Arabic and English texts sit side by side, so its dialog is wider. */}
      <DialogContent
        showCloseButton={false}
        className={`max-w-lg rounded-2xl border-gray-100 p-0 gap-0 overflow-hidden ${section.id === "hero" ? "sm:max-w-2xl" : ""}`}
      >
        {/* ── Header ── */}
        <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
          <div>
            <h3 className="text-sm font-bold text-[var(--color-ceramic)]">Edit content</h3>
            <p className="mt-0.5 text-xs text-[var(--color-slate)]">
              for <span className="font-semibold text-[var(--color-ceramic)]">{section.label}</span>
            </p>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 transition-colors hover:bg-gray-100">
            <X className="h-4 w-4 text-[var(--color-slate)]" />
          </button>
        </div>

        {/* ── Body ── */}
        <div className="max-h-[70vh] space-y-6 overflow-y-auto px-5 py-4">
          {(section.id === "featured" || section.id === "brands") && (
            <div className="space-y-2.5">
              <ImageField
                label="Side image"
                value={imageUrl}
                onChange={setImageUrl}
                slugHint="storefront"
                uploadMode="banner"
              />
              <ToggleRow
                checked={imageMobile}
                onChange={setImageMobile}
                label="Show the image on phones"
                hint={"On: it sits above the products. Off: phones skip it. Computers always show it beside the products."}
              />
            </div>
          )}

          {section.id === "featured" && (
            <div className="space-y-2.5">
              <label className="block text-xs font-semibold text-[var(--color-ceramic)]">Row above the products</label>
              <ChoicePicker
                options={CHIPS_STYLE_OPTIONS}
                value={chipsStyle}
                defaultValue="icons"
                onChange={setChipsStyle}
              />
              {chipsStyle !== "hidden" && (
                <ToggleRow
                  checked={chipsMobile}
                  onChange={setChipsMobile}
                  label="Show this row on phones"
                  hint="Separate from the image above: show either one, both or neither. Computers always show the row."
                />
              )}
              {chipsStyle === "brands" && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[var(--color-ceramic)]">Logo size</label>
                  <ChoicePicker
                    options={LOGO_SIZE_OPTIONS}
                    value={logoSize}
                    defaultValue={DEFAULT_BRAND_LOGO_SIZE}
                    onChange={setLogoSize}
                  />
                  <p className="text-[11px] leading-snug text-[var(--color-slate)]">
                    Shows the same logos as the Top Brands section. Add, change or zoom a logo there.
                  </p>
                </div>
              )}
            </div>
          )}

          {section.id === "featured" && (chipsStyle === "icons" || chipsStyle === "names") && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-[var(--color-ceramic)]">
                  Filter chips
                  <span className="ml-1.5 font-normal text-[var(--color-slate)]">
                    — empty uses the automatic category chips
                  </span>
                </label>
                <Button
                  type="button" variant="outline" size="sm"
                  onClick={() => setChips((prev) => [...prev, { label: "", image_url: "", href: "" }])}
                  className="h-7 px-2.5 text-[11px] border-dashed border-gray-200"
                >
                  <Plus className="mr-1 h-3 w-3" /> Add chip
                </Button>
              </div>
              <div className="space-y-3">
                {chips.map((chip, i) => (
                  <div key={i} className="space-y-2 rounded-xl border border-gray-100 p-2.5">
                    <div className="flex items-start gap-2">
                      <div className="flex-1 space-y-2">
                        <Input
                          value={chip.label ?? ""}
                          onChange={(e) => updateChip(i, { label: e.target.value })}
                          placeholder="Label (optional — photo/icon only if blank)"
                          className="h-8 text-xs border-gray-100"
                        />
                        <Input
                          value={chip.href ?? ""}
                          onChange={(e) => updateChip(i, { href: e.target.value })}
                          placeholder="/products?brand=Apple (optional — defaults to /products)"
                          className="h-8 text-xs border-gray-100 font-mono"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => removeChip(i)}
                        className="rounded-lg p-1.5 text-gray-300 transition-colors hover:bg-red-50 hover:text-red-500"
                        title="Remove chip"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <ImageField
                      label="Photo"
                      value={chip.image_url}
                      onChange={(url) => updateChip(i, { image_url: url })}
                      slugHint="storefront-chips"
                    />
                  </div>
                ))}
                {chips.length === 0 && (
                  <p className="text-[11px] text-gray-300">No custom chips — showing the automatic category row.</p>
                )}
              </div>
            </div>
          )}

          {section.id === "brands" && (
            <div className="space-y-2.5">
              <label className="block text-xs font-semibold text-[var(--color-ceramic)]">Logo size</label>
              <ChoicePicker
                options={LOGO_SIZE_OPTIONS}
                value={logoSize}
                defaultValue={DEFAULT_BRAND_LOGO_SIZE}
                onChange={setLogoSize}
              />
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-[var(--color-ceramic)]">
                  Brands
                  <span className="ml-1.5 font-normal text-[var(--color-slate)]">
                    — empty uses the built-in logo row
                  </span>
                </label>
                <Button
                  type="button" variant="outline" size="sm"
                  onClick={() => setBrands((prev) => [...prev, { name: "", logo_url: "" }])}
                  className="h-7 px-2.5 text-[11px] border-dashed border-gray-200"
                >
                  <Plus className="mr-1 h-3 w-3" /> Add brand
                </Button>
              </div>
              <div className="space-y-3">
                {brands.map((brand, i) => (
                  <div key={i} className="flex items-start gap-2 rounded-xl border border-gray-100 p-2.5">
                    <div className="flex-1 space-y-2">
                      <Input
                        value={brand.name}
                        onChange={(e) => updateBrand(i, { name: e.target.value })}
                        placeholder="Brand name"
                        className="h-8 text-xs border-gray-100"
                      />
                      <ImageField
                        label="Logo"
                        value={brand.logo_url}
                        onChange={(url) => updateBrand(i, { logo_url: url })}
                        slugHint="storefront-brands"
                      />
                      {(brand.logo_url || brand.name.trim()) && (
                        <LogoZoom
                          brand={brand}
                          size={logoSize}
                          onChange={(logo_scale) => updateBrand(i, { logo_scale })}
                        />
                      )}
                      <label className="flex items-center gap-1.5 text-[11px] text-[var(--color-slate)]">
                        <input
                          type="checkbox"
                          checked={brand.show_label !== false}
                          onChange={(e) => updateBrand(i, { show_label: e.target.checked })}
                          className="h-3.5 w-3.5 accent-[var(--color-action)]"
                        />
                        Show name below logo
                      </label>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeBrand(i)}
                      className="rounded-lg p-1.5 text-gray-300 transition-colors hover:bg-red-50 hover:text-red-500"
                      title="Remove brand"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
                {brands.length === 0 && (
                  <p className="text-[11px] text-gray-300">No custom brands — showing the built-in row.</p>
                )}
              </div>
            </div>
          )}

          {section.id === "newsletter" && (
            <div className="space-y-2">
              <label className="text-xs font-semibold text-[var(--color-ceramic)]">Background</label>
              <SurfacePicker
                label="Newsletter background"
                options={NEWSLETTER_SURFACES}
                samples={SURFACE_SAMPLE}
                value={surface}
                onChange={setSurface}
                notice={surface === "lime" ? LIME_NOTICE : undefined}
              />
            </div>
          )}

          {section.id === "categories" && (
            <>
              <div className="space-y-1.5">
                <span className="text-xs font-semibold text-[var(--color-ceramic)]">Layout</span>
                <ChoicePicker
                  options={TILE_LAYOUT_OPTIONS}
                  value={tileLayout}
                  defaultValue="uniform"
                  onChange={setTileLayout}
                />
                <p className="text-[10px] leading-snug text-[var(--color-slate)]">
                  {uniform
                    ? "Every category is the same square, with no featured card. Each tile's own frame and background below are kept but not used — switch back to bring them back."
                    : "Each tile picks its frame and background from a fixed set. The big \"Featured\" card is optional — give no tile that frame and there is none."}
                  {" "}Each category can have one tile.
                </p>
              </div>

              <div className="space-y-1.5">
                <span className="text-xs font-semibold text-[var(--color-ceramic)]">Tile background</span>
                <ChoicePicker
                  options={TILE_BG_OPTIONS}
                  value={tileBackground}
                  defaultValue="white"
                  onChange={setTileBackground}
                />
                <p className="text-[10px] leading-snug text-[var(--color-slate)]">
                  {tileBackground === "white"
                    ? "Works with any photo: cut-outs, and photos on a white background."
                    : "Use cut-out photos with a transparent background. A photo on white shows as a white box on the grey."}
                </p>
              </div>

              {!uniform && (
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-[var(--color-ceramic)]">Featured tile background</label>
                  <SurfacePicker
                    label="Featured tile background"
                    options={FEATURED_SURFACES}
                    samples={SURFACE_SAMPLE}
                    value={featuredSurface}
                    onChange={setFeaturedSurface}
                    notice={featuredSurface === "lime" ? LIME_NOTICE : undefined}
                  />
                </div>
              )}

              <ToggleRow
                checked={showAllTile}
                onChange={setShowAllTile}
                label={"Show the \"All categories\" tile"}
                hint={"The last tile, with small photos of your categories, links to the page listing every category."}
              />

              <ToggleRow
                checked={subLabels}
                onChange={setSubLabels}
                label={"Show a sub line on every tile"}
                hint={"On: each tile shows its sub line, or \"Shop now\" if it has none. Off: no tile shows one, so the grid stays even."}
              />

              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-[var(--color-ceramic)]">
                    Tiles
                    <span className="ml-1.5 font-normal text-[var(--color-slate)]">
                      — empty uses the automatic icon strip
                    </span>
                  </label>
                  <Button
                    type="button" variant="outline" size="sm"
                    // Starts on the first home-page category that has no tile yet. It used
                    // to start on categories[0] — alphabetically "Car Accessories" — and two
                    // tiles kept that by mistake while their photos were uploaded.
                    onClick={() => setTiles((prev) => [
                      ...prev,
                      {
                        category_slug:
                          categories.find((c) => !c.parent_id && c.is_visible && c.in_carousel && !prev.some((t) => t.category_slug === c.slug))?.slug ?? "",
                        label: "", sublabel: "", image_url: "",
                      },
                    ])}
                    disabled={categories.length === 0}
                    className="h-7 px-2.5 text-[11px] border-dashed border-gray-200"
                  >
                    <Plus className="mr-1 h-3 w-3" /> Add tile
                  </Button>
                </div>
                <div className="space-y-3">
                  {tiles.map((tile, i) => {
                    const cat = categories.find((c) => c.slug === tile.category_slug);
                    const hidden = cat && !(cat.is_visible && cat.in_carousel);
                    const firstUse = tiles.findIndex((t) => t.category_slug === tile.category_slug);
                    const duplicateOf = tile.category_slug && firstUse < i ? firstUse + 1 : null;
                    const frame = tile.frame ?? (i === 0 ? "featured" : "square");
                    const effective = tile.surface ?? (frame === "featured" ? featuredSurface : "light");
                    const neonTiles = tiles.filter((t, k) => {
                      const f = t.frame ?? (k === 0 ? "featured" : "square");
                      return (t.surface ?? (f === "featured" ? featuredSurface : "light")) === "lime";
                    }).length;
                    return (
                      <div key={i} className="space-y-2 rounded-xl border border-gray-100 p-2.5">
                        <div className="flex items-start gap-2">
                          <select
                            value={tile.category_slug}
                            onChange={(e) => updateTile(i, { category_slug: e.target.value })}
                            className="h-8 flex-1 rounded-lg border border-gray-100 bg-white px-2 text-xs text-[var(--color-ceramic)]"
                          >
                            <option value="" disabled>Choose a category…</option>
                            {categories.map((c) => (
                              <option
                                key={c.id}
                                value={c.slug}
                                disabled={c.slug !== tile.category_slug && tiles.some((t) => t.category_slug === c.slug)}
                              >
                                {c.name}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => removeTile(i)}
                            className="rounded-lg p-1.5 text-gray-300 transition-colors hover:bg-red-50 hover:text-red-500"
                            title="Remove tile"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        {duplicateOf && (
                          <p className="text-[10px] font-medium text-red-600">
                            Tile {duplicateOf} already shows this category, so the home page skips this
                            one. Choose the category this photo is for.
                          </p>
                        )}
                        {hidden && (
                          <p className="text-[10px] font-medium text-amber-500">
                            Hidden or not in the home carousel — this tile won&apos;t appear until fixed at
                            Categories.
                          </p>
                        )}
                        <Input
                          value={tile.label ?? ""}
                          onChange={(e) => updateTile(i, { label: e.target.value })}
                          placeholder={cat?.name ? `Label (defaults to "${cat.name}")` : "Label"}
                          className="h-8 text-xs border-gray-100"
                        />
                        <Input
                          value={tile.sublabel ?? ""}
                          onChange={(e) => updateTile(i, { sublabel: e.target.value })}
                          placeholder={subLabels ? 'Sub line, e.g. "Below EGP 399" (empty shows "Shop now")' : 'Sub line — hidden while "Show a sub line" is off'}
                          className="h-8 text-xs border-gray-100"
                        />
                        {!uniform && (<>
                        <div className="space-y-1">
                          <span className="text-[11px] font-semibold text-[var(--color-ceramic)]">Frame</span>
                          <ChoicePicker
                            options={FRAME_OPTIONS}
                            value={tile.frame}
                            defaultValue={i === 0 ? "featured" : "square"}
                            onChange={(frame) => updateTile(i, { frame })}
                          />
                        </div>
                        <div className="space-y-1">
                          <span className="text-[11px] font-semibold text-[var(--color-ceramic)]">Background</span>
                          <div role="radiogroup" aria-label={`Tile ${i + 1} background`} className="flex flex-wrap items-center gap-1.5">
                            {TILE_SURFACES.map((opt) => {
                              const on = tile.surface === opt.value;
                              return (
                                <button
                                  key={opt.label}
                                  type="button"
                                  role="radio"
                                  aria-checked={on}
                                  onClick={() => updateTile(i, { surface: opt.value })}
                                  className={[
                                    "flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[10px] font-semibold transition-all",
                                    on
                                      ? "border-[var(--color-action)] bg-[var(--color-action-soft)] text-[var(--color-action)]"
                                      : "border-gray-200 text-[var(--color-slate)] hover:border-gray-300",
                                  ].join(" ")}
                                >
                                  {opt.value && (
                                    <span
                                      className="h-3 w-3 rounded-full ring-1 ring-black/15"
                                      style={{ backgroundColor: SURFACE_SAMPLE[opt.value].bg }}
                                    />
                                  )}
                                  {opt.label}
                                </button>
                              );
                            })}
                          </div>
                          <p className="text-[10px] text-gray-400">
                            Default: the featured background above for a featured tile, the tile background for the rest.
                          </p>
                          {effective === "lime" && neonTiles > 1 && (
                            <p className="rounded-lg bg-amber-50 px-2.5 py-1.5 text-[10px] text-amber-800">
                              Neon is for one tile at most — {neonTiles} tiles are neon now. {LIME_NOTICE}
                            </p>
                          )}
                        </div>
                        </>)}
                        <ImageField
                          label="Photo"
                          value={tile.image_url}
                          onChange={(url) => updateTile(i, { image_url: url })}
                          slugHint="storefront-categories"
                          uploadMode="cutout"
                        />
                        <p className="text-[10px] leading-snug text-gray-400">
                          Best: one product cut out on a transparent background. The upload keeps it
                          transparent. A photo on white suits white tiles only.
                        </p>
                      </div>
                    );
                  })}
                  {tiles.length === 0 && (
                    <p className="text-[11px] text-gray-300">
                      {categories.length === 0
                        ? "Loading categories…"
                        : "No custom tiles — showing the automatic icon strip."}
                    </p>
                  )}
                </div>
              </div>
            </>
          )}

          {section.id === "hero" && (
            <div className="space-y-2">
              <span className="text-xs font-semibold text-[var(--color-ceramic)]">Hero style</span>
              <SurfacePicker
                label="Hero style"
                options={HERO_VARIANT_OPTIONS}
                samples={HERO_VARIANT_SAMPLE}
                value={heroVariant}
                onChange={setHeroVariant}
                notice={heroVariant === "neon" ? HERO_NEON_NOTICE : undefined}
              />
              <p className="text-[10px] leading-snug text-[var(--color-slate)]">
                Applies to every slide. Texts, images and each style&apos;s backgrounds are kept when you switch.
              </p>
            </div>
          )}

          {section.id === "hero" && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-[var(--color-ceramic)]">
                  Slides
                  <span className="ml-1.5 font-normal text-[var(--color-slate)]">
                    — empty uses the built-in 3 photos
                  </span>
                </label>
                <Button
                  type="button" variant="outline" size="sm"
                  onClick={() => setSlides((prev) => [
                    ...prev,
                    { layout: "split", desktop_image_url: "", mobile_image_url: "", href: "" },
                  ])}
                  className="h-7 px-2.5 text-[11px] border-dashed border-gray-200"
                >
                  <Plus className="mr-1 h-3 w-3" /> Add slide
                </Button>
              </div>
              <div className="space-y-3">
                {slides.map((slide, i) => {
                  const layout = slide.layout ?? "split";
                  return (
                  <div key={i} className="space-y-3 rounded-xl border border-gray-100 p-2.5">
                    <div className="flex items-start gap-2">
                      <div className="min-w-0 flex-1 space-y-2.5">
                        <div className="space-y-1.5">
                          <span className="text-xs font-semibold text-[var(--color-ceramic)]">Slide {i + 1}: layout</span>
                          <ChoicePicker
                            options={LAYOUT_OPTIONS}
                            value={slide.layout}
                            defaultValue="split"
                            onChange={(v) => updateSlide(i, { layout: v })}
                          />
                          <p className="text-[10px] leading-snug text-[var(--color-slate)]">{LAYOUT_HELP[layout]}</p>
                        </div>
                        {layout === "split" && (
                          <>
                            <div className="space-y-1.5 border-t border-dashed border-gray-100 pt-2.5">
                              <span className="text-xs font-semibold text-[var(--color-ceramic)]">
                                Background
                                <span className="ml-1.5 font-normal text-[var(--color-slate)]">
                                  — in the {heroVariant === "neon" ? "Signal Neon" : "Standard"} style
                                </span>
                              </span>
                              {heroVariant === "neon" ? (
                                <ChoicePicker
                                  options={NEON_BG_OPTIONS}
                                  value={slide.neon_bg}
                                  defaultValue="signal"
                                  onChange={(v) => updateSlide(i, { neon_bg: v })}
                                />
                              ) : (
                                <ChoicePicker
                                  options={STANDARD_BG_OPTIONS}
                                  value={slide.standard_bg}
                                  defaultValue="light"
                                  onChange={(v) => updateSlide(i, { standard_bg: v })}
                                />
                              )}
                            </div>
                            <div className="space-y-2 border-t border-dashed border-gray-100 pt-2.5">
                              <span className="block text-xs font-semibold text-[var(--color-ceramic)]">
                                Text
                                <span className="ml-1.5 font-normal text-[var(--color-slate)]">
                                  — leave a field empty to use the site&apos;s default text
                                </span>
                              </span>
                              <HeroTextPair field="eyebrow"     label="Eyebrow"     slide={slide} onChange={(p) => updateSlide(i, p)} />
                              <HeroTextPair field="heading"     label="Heading"     slide={slide} onChange={(p) => updateSlide(i, p)} />
                              <HeroTextPair field="description" label="Description" slide={slide} onChange={(p) => updateSlide(i, p)} />
                              <HeroTextPair field="cta_label"   label="Button text" slide={slide} onChange={(p) => updateSlide(i, p)} />
                              <label className="block space-y-1">
                                <span className="text-[10px] font-semibold text-[var(--color-ceramic)]">Button link</span>
                                <Input
                                  value={slide.cta_href ?? ""}
                                  onChange={(e) => updateSlide(i, { cta_href: e.target.value })}
                                  placeholder="/products (optional — empty uses the image link below)"
                                  className="h-8 text-xs md:text-xs border-gray-100 font-mono"
                                />
                                <LinkError href={slide.cta_href} />
                              </label>
                            </div>
                          </>
                        )}
                        <div className="space-y-1.5 border-t border-dashed border-gray-100 pt-2.5">
                          <ImageField
                            label="Desktop image"
                            value={slide.desktop_image_url}
                            onChange={(url) => updateSlide(i, { desktop_image_url: url })}
                            slugHint="storefront-hero"
                            uploadMode="banner"
                          />
                          {/* Only "full" shows the desktop image in its own shape. */}
                          {layout === "full" && (
                            <ChoicePicker
                              options={DESKTOP_RATIO_OPTIONS}
                              value={slide.desktop_aspect_ratio}
                              defaultValue="wide-banner"
                              onChange={(v) => updateSlide(i, { desktop_aspect_ratio: v })}
                            />
                          )}
                        </div>
                        <div className="space-y-1.5 border-t border-dashed border-gray-100 pt-2.5">
                          <ImageField
                            label={layout === "full"
                              ? "Mobile image (optional — falls back to desktop)"
                              : "Image beside the text (optional — falls back to desktop)"}
                            value={slide.mobile_image_url}
                            onChange={(url) => updateSlide(i, { mobile_image_url: url })}
                            slugHint="storefront-hero"
                            uploadMode="banner"
                          />
                          <ChoicePicker
                            options={MOBILE_RATIO_OPTIONS}
                            value={slide.mobile_aspect_ratio}
                            defaultValue="square"
                            onChange={(v) => updateSlide(i, { mobile_aspect_ratio: v })}
                          />
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeSlide(i)}
                        className="rounded-lg p-1.5 text-gray-300 transition-colors hover:bg-red-50 hover:text-red-500"
                        title="Remove slide"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <label className="block space-y-1">
                      <span className="text-[10px] font-semibold text-[var(--color-ceramic)]">Image link</span>
                      <Input
                        value={slide.href ?? ""}
                        onChange={(e) => updateSlide(i, { href: e.target.value })}
                        placeholder="/products (optional — leave blank for a non-clickable image)"
                        className="h-8 text-xs border-gray-100 font-mono"
                      />
                      <LinkError href={slide.href} />
                    </label>
                  </div>
                  );
                })}
                {slides.length === 0 && (
                  <p className="text-[11px] text-gray-300">No custom slides — showing the built-in 3 photos.</p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* ── Footer ── */}
        <div className="flex items-center justify-end gap-2 border-t border-gray-100 bg-[var(--color-obsidian)] px-5 py-3.5">
          <Button variant="outline" onClick={onClose} className="h-8 px-4 text-xs border-gray-200">
            Cancel
          </Button>
          <Button
            onClick={handleConfirm}
            className="h-8 px-4 text-xs bg-[var(--color-ceramic)] text-white hover:bg-[var(--color-ceramic)]/90"
          >
            Apply
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
