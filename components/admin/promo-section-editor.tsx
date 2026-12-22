"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronUp, Film, Loader2, Play, Plus, ShoppingBag, Trash2, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ProductSelectorModal } from "@/components/admin/product-selector-modal";
import {
  ChoicePicker, ImageField, LIME_NOTICE, LinkError, SURFACE_SAMPLE, SurfacePicker, TextPair,
} from "@/components/admin/section-content-editor";
import type { PageSection } from "@/components/admin/section-manager";
import type { SearchProduct } from "@/app/api/admin/products/search/route";
import { uploadCustomerVideo } from "@/lib/admin-upload";
import { isInternalPath } from "@/lib/safe-redirect";
import {
  hasStoryContent, MAX_STORIES, PROMO_TEXT_LIMITS, STORY_TEXT_LIMITS,
  type CustomerStory, type PromoContent, type PromoImageFit,
} from "@/lib/promo";
import type { SectionSurface } from "@/lib/surfaces";

/**
 * Editor for the optional home sections added with "Add section": two cards, customer
 * videos, big banner (lib/promo.ts). Same pattern as SectionContentEditor: nothing leaves
 * this dialog until Apply, and nothing reaches the store until the Builder's Save.
 */

const SURFACE_OPTIONS: { value: SectionSurface; label: string; hint: string }[] = [
  { value: "light",    label: "Light grey", hint: "Default. Works with any photo" },
  { value: "graphite", label: "Graphite",   hint: "Dark, with a neon button" },
  { value: "lime",     label: "Neon",       hint: "Campaigns only. One neon block per page" },
];

const FIT_OPTIONS: { value: PromoImageFit; label: string; hint: string }[] = [
  { value: "contain", label: "Show all of it", hint: "Product on a transparent background" },
  { value: "cover",   label: "Fill the space", hint: "Photos. The edges may be cropped" },
];

const RATING_OPTIONS = ["none", "1", "2", "3", "4", "5"].map((value) => ({
  value,
  label: value === "none" ? "None" : `${value}★`,
  hint:  value === "none" ? "No stars" : "out of 5",
}));

/** An empty or blank text is left out instead of saved as "". */
const orUnset = (v: string | undefined) => v?.trim() || undefined;

/** A pasted link to this store as the path the site needs: no domain, and no /ar or /en,
    because the site adds the visitor's language itself. */
function toStorePath(v: string): string {
  let path = v.trim();
  try {
    const url = new URL(path);
    if (url.host !== window.location.host) return path;
    path = url.pathname + url.search + url.hash;
  } catch { /* not a full address */ }
  return path.replace(/^\/(ar|en)(?=[/?#]|$)/, "") || (path ? "/" : "");
}

function cleanPromo(c: PromoContent): PromoContent {
  return {
    ...c,
    image_url:      orUnset(c.image_url),
    heading_ar:     orUnset(c.heading_ar),
    heading_en:     orUnset(c.heading_en),
    description_ar: orUnset(c.description_ar),
    description_en: orUnset(c.description_en),
    cta_label_ar:   orUnset(c.cta_label_ar),
    cta_label_en:   orUnset(c.cta_label_en),
    href:           orUnset(toStorePath(c.href ?? "")),
  };
}

function cleanStory(s: CustomerStory): CustomerStory {
  return {
    ...s,
    video_url:  orUnset(s.video_url),
    poster_url: orUnset(s.poster_url),
    name:       orUnset(s.name),
    quote_ar:   orUnset(s.quote_ar),
    quote_en:   orUnset(s.quote_en),
  };
}

const badLink = (c: PromoContent) => !!c.href?.trim() && !isInternalPath(toStorePath(c.href));

const groupTitle = "block text-xs font-semibold text-[var(--color-ceramic)]";
const hintText = "text-[10px] leading-snug text-[var(--color-slate)]";
const iconButton =
  "rounded-lg p-1.5 text-[var(--color-slate)] transition-colors hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-20";

/** All the fields of one card, or of the banner. */
function PromoFields({ content, onChange }: { content: PromoContent; onChange: (patch: Partial<PromoContent>) => void }) {
  const surface = content.surface ?? "light";
  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <ImageField
          label="Image"
          value={content.image_url}
          onChange={(url) => onChange({ image_url: url })}
          slugHint="storefront-promo"
          uploadMode="banner"
          resetLabel="Remove"
        />
        <ChoicePicker
          options={FIT_OPTIONS}
          value={content.image_fit}
          defaultValue="contain"
          onChange={(v) => onChange({ image_fit: v })}
        />
      </div>

      <div className="space-y-1.5">
        <span className={groupTitle}>Background</span>
        <SurfacePicker
          options={SURFACE_OPTIONS}
          samples={SURFACE_SAMPLE}
          value={surface}
          onChange={(v) => onChange({ surface: v })}
          label="Background"
          notice={surface === "lime" ? LIME_NOTICE : undefined}
        />
      </div>

      <div className="space-y-2">
        <span className={groupTitle}>
          Text
          <span className="ml-1.5 font-normal text-[var(--color-slate)]">
            — a language left empty shows the other one
          </span>
        </span>
        <TextPair
          label="Heading" max={PROMO_TEXT_LIMITS.heading}
          ar={content.heading_ar} en={content.heading_en}
          onChange={(lang, v) => onChange({ [`heading_${lang}`]: v })}
        />
        <TextPair
          label="Description" max={PROMO_TEXT_LIMITS.description} multiline
          ar={content.description_ar} en={content.description_en}
          onChange={(lang, v) => onChange({ [`description_${lang}`]: v })}
        />
        <TextPair
          label="Button text" max={PROMO_TEXT_LIMITS.cta_label}
          ar={content.cta_label_ar} en={content.cta_label_en}
          onChange={(lang, v) => onChange({ [`cta_label_${lang}`]: v })}
        />
        <label className="block space-y-1">
          <span className="text-[10px] font-semibold text-[var(--color-ceramic)]">Link</span>
          <Input
            dir="ltr"
            value={content.href ?? ""}
            onChange={(e) => onChange({ href: e.target.value })}
            onBlur={() => onChange({ href: toStorePath(content.href ?? "") })}
            placeholder="/products"
            className="h-8 border-gray-100 font-mono text-xs md:text-xs"
          />
          <LinkError href={content.href} />
          <span className={`block ${hintText}`}>
            Opens when the visitor presses the button or the block. Without a link there is no button.
          </span>
        </label>
      </div>
    </div>
  );
}

/** The customer's video: upload, replace or remove. Also takes the still picture. */
function VideoField({ value, onChange, onBusy }: {
  value: string | undefined;
  onChange: (patch: Pick<CustomerStory, "video_url" | "poster_url">) => void;
  onBusy: (busy: boolean) => void;
}) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  async function handleFile(file: File) {
    setUploading(true);
    onBusy(true);
    setError("");
    try {
      const { videoUrl, posterUrl } = await uploadCustomerVideo(file);
      // The still always follows the video: an old one would show another customer.
      onChange({ video_url: videoUrl, poster_url: posterUrl ?? undefined });
      if (!posterUrl) setError("The video is up, but no still picture could be taken. Add one below.");
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : "Upload failed. Check your connection and try again.");
    } finally {
      setUploading(false);
      onBusy(false);
    }
  }

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <span className={groupTitle}>Video</span>
        {value && !uploading && (
          <button
            type="button"
            onClick={() => onChange({ video_url: undefined })}
            className="text-[10px] text-[var(--color-slate)] transition-colors hover:text-red-500"
          >
            Remove
          </button>
        )}
      </div>
      <div className="flex items-center gap-3">
        {value ? (
          <a
            href={value}
            target="_blank"
            rel="noreferrer"
            title="Watch the video in a new tab"
            aria-label="Watch the video in a new tab"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[var(--color-action)] text-white transition-colors hover:bg-[var(--color-action-hover)]"
          >
            <Play className="h-5 w-5 fill-current" strokeWidth={0} aria-hidden />
          </a>
        ) : (
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-gray-100 bg-[var(--color-obsidian)]">
            <Film className="h-5 w-5 text-gray-300" aria-hidden />
          </div>
        )}
        <div className="min-w-0 flex-1 space-y-1.5">
          <input
            ref={fileRef}
            type="file"
            accept="video/mp4,video/webm,video/quicktime"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleFile(f);
              e.target.value = "";
            }}
          />
          <Button
            type="button" variant="outline" size="sm"
            disabled={uploading}
            onClick={() => fileRef.current?.click()}
            className="h-7 border-gray-200 px-2.5 text-[11px]"
          >
            {uploading ? <Loader2 className="mr-1 h-3 w-3 animate-spin" /> : <Upload className="mr-1 h-3 w-3" />}
            {uploading ? "Uploading…" : value ? "Replace video" : "Upload video"}
          </Button>
          <p className={hintText}>MP4, up to 15 MB. A video saved from WhatsApp is usually right.</p>
          {error && <p role="alert" className="text-[10px] leading-snug text-red-600">{error}</p>}
        </div>
      </div>
    </div>
  );
}

/** A row has its own key, so an upload that finishes after the rows were moved or removed
    still lands on the customer it belongs to. */
interface StoryRow { key: number; story: CustomerStory }

function StoriesFields({ rows, setRows, onBusy }: {
  rows: StoryRow[];
  setRows: React.Dispatch<React.SetStateAction<StoryRow[]>>;
  onBusy: (busy: boolean) => void;
}) {
  const nextKey = useRef(rows.length);
  // `ids` is kept here, not built while rendering: the picker resets its selection
  // whenever it receives a new array.
  const [picker, setPicker] = useState<{ key: number; ids: string[] } | null>(null);
  /** Product id ⇒ name; null ⇒ looked up and not on sale. */
  const [names, setNames] = useState<Record<string, string | null>>({});

  const unknown = [...new Set(rows.map((r) => r.story.product_id).filter((id): id is string => !!id && !(id in names)))].join(",");
  useEffect(() => {
    if (!unknown) return;
    fetch(`/api/admin/products/search?ids=${encodeURIComponent(unknown)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error())))
      .then(({ products }: { products: SearchProduct[] }) => {
        const found = new Map(products.map((p) => [p.id, p.name]));
        setNames((prev) => ({
          ...prev,
          ...Object.fromEntries(unknown.split(",").map((id) => [id, found.get(id) ?? null])),
        }));
      })
      .catch(() => { /* the row keeps showing "Loading…"; the saved product is untouched */ });
  }, [unknown]);

  const update = (key: number, patch: Partial<CustomerStory>) =>
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, story: { ...r.story, ...patch } } : r)));
  const move = (i: number, step: -1 | 1) =>
    setRows((prev) => {
      const list = [...prev];
      [list[i], list[i + step]] = [list[i + step], list[i]];
      return list;
    });

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className={groupTitle}>
          Customers
          <span className="ml-1.5 font-normal text-[var(--color-slate)]">— {rows.length} of {MAX_STORIES}</span>
        </span>
        <Button
          type="button" variant="outline" size="sm"
          disabled={rows.length >= MAX_STORIES}
          onClick={() => {
            const key = nextKey.current++;
            setRows((prev) => [...prev, { key, story: {} }]);
          }}
          className="h-7 border-dashed border-gray-200 px-2.5 text-[11px]"
        >
          <Plus className="mr-1 h-3 w-3" /> Add customer
        </Button>
      </div>

      {rows.length === 0 && (
        <p className={hintText}>No customers yet. The section stays off the home page until you add one.</p>
      )}

      {rows.map(({ key, story }, i) => (
        <div key={key} className="space-y-3 rounded-xl border border-gray-100 p-3">
          <div className="flex items-center justify-between">
            <span className={groupTitle}>Customer {i + 1}</span>
            <div className="flex items-center">
              <button type="button" className={iconButton} disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move customer ${i + 1} up`}>
                <ChevronUp className="h-3.5 w-3.5" />
              </button>
              <button type="button" className={iconButton} disabled={i === rows.length - 1} onClick={() => move(i, 1)} aria-label={`Move customer ${i + 1} down`}>
                <ChevronDown className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                className={`${iconButton} hover:bg-red-50 hover:text-red-500`}
                onClick={() => setRows((prev) => prev.filter((r) => r.key !== key))}
                aria-label={`Remove customer ${i + 1}`}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <VideoField value={story.video_url} onChange={(patch) => update(key, patch)} onBusy={onBusy} />
          <ImageField
            label={story.video_url ? "Picture before it plays" : "Or a photo instead of a video"}
            value={story.poster_url}
            onChange={(url) => update(key, { poster_url: url })}
            slugHint="storefront-customers"
            uploadMode="banner"
            resetLabel="Remove"
          />
          {!hasStoryContent(story) && (
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-[11px] text-amber-800">
              This customer shows on the site once there is a video or a photo.
            </p>
          )}

          <label className="block space-y-1">
            <span className="text-[10px] font-semibold text-[var(--color-ceramic)]">Name</span>
            <Input
              dir="auto"
              value={story.name ?? ""}
              maxLength={STORY_TEXT_LIMITS.name}
              onChange={(e) => update(key, { name: e.target.value })}
              className="h-8 border-gray-100 text-xs md:text-xs"
            />
          </label>
          <TextPair
            label="What they said" max={STORY_TEXT_LIMITS.quote} multiline
            ar={story.quote_ar} en={story.quote_en}
            onChange={(lang, v) => update(key, { [`quote_${lang}`]: v })}
          />
          <div className="space-y-1">
            <span className="text-[10px] font-semibold text-[var(--color-ceramic)]">Rating</span>
            <ChoicePicker
              options={RATING_OPTIONS}
              value={story.rating ? String(story.rating) : undefined}
              defaultValue="none"
              onChange={(v) => update(key, { rating: v === "none" ? undefined : Number(v) })}
            />
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button" variant="outline" size="sm"
              onClick={() => setPicker({ key, ids: story.product_id ? [story.product_id] : [] })}
              className="h-7 shrink-0 border-gray-200 px-2.5 text-[11px]"
            >
              <ShoppingBag className="mr-1 h-3 w-3" /> Product they bought
            </Button>
            <span dir="auto" className="min-w-0 truncate text-[11px] text-[var(--color-slate)]">
              {!story.product_id
                ? "None"
                : !(story.product_id in names)
                  ? "Loading…"
                  : names[story.product_id] ?? "Not on sale now, so the card hides it"}
            </span>
          </div>
        </div>
      ))}

      {picker && (
        <ProductSelectorModal
          open
          single
          onClose={() => setPicker(null)}
          sectionLabel="this customer"
          initialSelected={picker.ids}
          onConfirm={(ids) => update(picker.key, { product_id: ids[0] })}
        />
      )}
    </div>
  );
}

export function PromoSectionEditor({ section, onClose, onConfirm }: {
  section: PageSection;
  onClose: () => void;
  onConfirm: (patch: Partial<PageSection>) => void;
}) {
  // Mounted afresh for every edit (section-manager.tsx), so the initial state is enough.
  const [label,   setLabel]   = useState(section.label);
  const [cards,   setCards]   = useState<PromoContent[]>([section.cards?.[0] ?? {}, section.cards?.[1] ?? {}]);
  const [banner,  setBanner]  = useState<PromoContent>(section.banner ?? {});
  const [titleAr, setTitleAr] = useState(section.title_ar ?? "");
  const [titleEn, setTitleEn] = useState(section.title_en ?? "");
  const [rows,    setRows]    = useState<StoryRow[]>(() => (section.stories ?? []).map((story, key) => ({ key, story })));
  const [uploads, setUploads] = useState(0);

  const invalidLink =
    section.type === "cards" ? cards.some(badLink) : section.type === "banner" && badLink(banner);

  function apply() {
    const patch: Partial<PageSection> = { label: orUnset(label) ?? section.label };
    if (section.type === "cards")  patch.cards  = cards.map(cleanPromo);
    if (section.type === "banner") patch.banner = cleanPromo(banner);
    if (section.type === "videos") {
      patch.title_ar = orUnset(titleAr);
      patch.title_en = orUnset(titleEn);
      // A row with nothing in it is dropped; one still missing its video is kept.
      patch.stories  = rows.map((r) => cleanStory(r.story)).filter((s) => Object.values(s).some((v) => v !== undefined));
    }
    onConfirm(patch);
    onClose();
  }

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent
        showCloseButton={false}
        className="max-w-lg gap-0 overflow-hidden rounded-2xl border-gray-100 p-0 sm:max-w-2xl"
      >
        <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
          <div>
            <h3 className="text-sm font-bold text-[var(--color-ceramic)]">Edit content</h3>
            <p className="mt-0.5 text-xs text-[var(--color-slate)]">
              for <span className="font-semibold text-[var(--color-ceramic)]">{section.label}</span>
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-1.5 transition-colors hover:bg-gray-100">
            <X className="h-4 w-4 text-[var(--color-slate)]" />
          </button>
        </div>

        <div className="max-h-[70vh] space-y-6 overflow-y-auto px-5 py-4">
          <label className="block space-y-1">
            <span className={groupTitle}>
              Name in the Builder
              <span className="ml-1.5 font-normal text-[var(--color-slate)]">— visitors don&apos;t see it</span>
            </span>
            <Input
              dir="auto"
              value={label}
              maxLength={60}
              onChange={(e) => setLabel(e.target.value)}
              className="h-8 border-gray-100 text-xs md:text-xs"
            />
          </label>

          {section.type === "cards" && cards.map((card, i) => (
            <fieldset key={i} className="rounded-xl border border-gray-100 p-3">
              <legend className="px-1 text-xs font-semibold text-[var(--color-ceramic)]">Card {i + 1}</legend>
              <PromoFields
                content={card}
                onChange={(patch) => setCards((prev) => prev.map((c, j) => (j === i ? { ...c, ...patch } : c)))}
              />
            </fieldset>
          ))}

          {section.type === "banner" && (
            <PromoFields content={banner} onChange={(patch) => setBanner((prev) => ({ ...prev, ...patch }))} />
          )}

          {section.type === "videos" && (
            <>
              <div className="space-y-1.5">
                <TextPair
                  label="Section heading" max={STORY_TEXT_LIMITS.title}
                  ar={titleAr} en={titleEn}
                  onChange={(lang, v) => (lang === "ar" ? setTitleAr : setTitleEn)(v)}
                />
                <p className={hintText}>Both empty: «عملاؤنا بيقولوا إيه» / &quot;What our customers say&quot;.</p>
              </div>
              <StoriesFields
                rows={rows}
                setRows={setRows}
                onBusy={(busy) => setUploads((n) => n + (busy ? 1 : -1))}
              />
            </>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-gray-100 bg-[var(--color-obsidian)] px-5 py-3.5">
          {(uploads > 0 || invalidLink) && (
            <span className="me-auto text-[11px] text-[var(--color-slate)]">
              {uploads > 0 ? "Wait for the video to finish uploading" : "Fix the link marked in red first"}
            </span>
          )}
          <Button variant="outline" onClick={onClose} className="h-8 border-gray-200 px-4 text-xs">
            Cancel
          </Button>
          <Button
            onClick={apply}
            disabled={uploads > 0 || invalidLink}
            className="h-8 bg-[var(--color-ceramic)] px-4 text-xs text-white hover:bg-[var(--color-ceramic)]/90"
          >
            Apply
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
