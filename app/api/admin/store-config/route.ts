import { NextRequest, NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { z } from "zod";
import { getClientIp } from "@/lib/get-client-ip";
import { rateLimit, rateLimitHeaders } from "@/lib/rate-limit";
import { requireAdmin } from "@/lib/supabase/require-admin";
import { isRenderableImage } from "@/lib/images";
import { isInternalPath } from "@/lib/safe-redirect";
import { HERO_TEXT_LIMITS } from "@/lib/hero";
import { MAX_PROMO_CARDS, MAX_STORIES, PROMO_KINDS, PROMO_TEXT_LIMITS, STORY_TEXT_LIMITS } from "@/lib/promo";
import { isStoreVideo } from "@/lib/videos";
import { BRAND_LOGO_SIZE_KEYS, CHIPS_STYLES, LOGO_ZOOM } from "@/lib/brand-logos";

const RL_READ  = { limit: 30, windowMs: 60_000 } as const;
const RL_WRITE = { limit: 10, windowMs: 60_000 } as const;

// ── Zod Schemas ───────────────────────────────────────────────────────────────

const ThemeSchema = z.object({
  primary:   z.string().regex(/^#[0-9a-fA-F]{6}$/, "Must be a valid hex colour"),
  secondary: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Must be a valid hex colour"),
  accent:    z.string().regex(/^#[0-9a-fA-F]{6}$/, "Must be a valid hex colour"),
  surface:   z.string().regex(/^#[0-9a-fA-F]{6}$/, "Must be a valid hex colour"),
  radius:    z.string().regex(/^[\d.]+rem$/, 'Must be e.g. "0.75rem"'),
  // Legacy: the button's colours are fixed since 2026-12-15 (lib/cart-button.ts). Still
  // accepted so a config saved with any of these can be re-saved.
  cart_button: z.enum(["two", "ink", "lime"]).optional(),
  search_hint_ar: z.string().trim().max(60).optional(),
  search_hint_en: z.string().trim().max(60).optional(),
});

// Every admin-supplied image URL feeds next/image sooner or later, and next/image
// throws (with no error boundary catching it — see lib/images.ts) for any host outside
// its remotePatterns allowlist. isRenderableImage() is that same allowlist — reusing it
// here means a URL that fails validation can never reach the DB in the first place, no
// matter which of the Builder's fields it came through.
const imageField = z.union([
  z.literal(""),
  z.string().refine(isRenderableImage, "Image host not allowed — use an uploaded image or an images.unsplash.com URL"),
]).optional();

// Same "" ⇒ clear-back-to-default shape as imageField, for the tile accent colour picker.
const hexColorField = z.union([
  z.literal(""),
  z.string().regex(/^#[0-9a-fA-F]{6}$/, "Must be a valid hex colour"),
]).optional();

const internalPathField = z.string().refine(isInternalPath, "Must be an internal path starting with /").optional();

const heroText = (field: keyof typeof HERO_TEXT_LIMITS) => z.string().max(HERO_TEXT_LIMITS[field]).optional();

// Named backgrounds only — the Builder offers no free colours (lib/store-config.ts).
const surfaceField = z.enum(["graphite", "light", "lime"]).optional();

// The optional sections added in the Builder (lib/promo.ts).
const promoText = (field: keyof typeof PROMO_TEXT_LIMITS) => z.string().max(PROMO_TEXT_LIMITS[field]).optional();
const storyText = (field: keyof typeof STORY_TEXT_LIMITS) => z.string().max(STORY_TEXT_LIMITS[field]).optional();

const PromoSchema = z.object({
  image_url:      imageField,
  image_fit:      z.enum(["contain", "cover"]).optional(),
  surface:        surfaceField,
  heading_ar:     promoText("heading"),
  heading_en:     promoText("heading"),
  description_ar: promoText("description"),
  description_en: promoText("description"),
  cta_label_ar:   promoText("cta_label"),
  cta_label_en:   promoText("cta_label"),
  href:           internalPathField,
});

const StorySchema = z.object({
  video_url:  z.string().refine(isStoreVideo, "Only videos uploaded here can be shown").optional(),
  poster_url: imageField,
  name:       storyText("name"),
  quote_ar:   storyText("quote"),
  quote_en:   storyText("quote"),
  rating:     z.number().int().min(1).max(5).optional(),
  product_id: z.string().min(1).optional(),
});

// Zod drops keys it doesn't know, so a PageSection field missing here is lost on save.
const SectionSchema = z.object({
  id:          z.string().min(1),
  type:        z.enum(PROMO_KINDS).optional(),
  label:       z.string().min(1),
  visible:     z.boolean(),
  order:       z.number().int().nonnegative(),
  product_ids: z.array(z.string()).optional(),  // PIM → CMS bridge
  image_url:   imageField,                      // featured / brands: side lifestyle photo
  show_image_mobile: z.boolean().optional(),    // featured / brands: that photo on phones
  brands: z.array(z.object({
    name:       z.string().min(1),
    logo_url:   imageField,
    show_label: z.boolean().optional(),
    logo_scale: z.number().min(LOGO_ZOOM.min).max(LOGO_ZOOM.max).optional(),
  })).optional(),                                // brands: overrides the built-in logo row
  logo_size:  z.enum(BRAND_LOGO_SIZE_KEYS).optional(), // brands / featured: the logo row's size
  tile_shape: z.enum(["square", "rounded", "circle"]).optional(),
  // hexColorField (not a bare regex) because the Builder's "Reset" buttons send "" to
  // clear back to the built-in default — a bare regex would reject that and fail the
  // save with a 422 the moment someone clicked Reset.
  tile_accent_color: hexColorField,
  tile_text_color:   hexColorField,
  tile_text_size:    z.enum(["sm", "md", "lg"]).optional(),
  tiles: z.array(z.object({
    category_slug: z.string().min(1),
    label:         z.string().optional(),
    sublabel:      z.string().optional(),
    image_url:     imageField,
    accent_color:  hexColorField,
    frame:         z.enum(["square", "rect", "circle", "featured"]).optional(),
    surface:       surfaceField,
    bg_color:      hexColorField,               // legacy; read as the nearest surface
  })).optional(),                                // categories: overrides the built-in icon tiles
  featured_surface: surfaceField,                // categories: the featured tile's background
  tile_sub_labels:  z.boolean().optional(),      // categories: sub line on every tile or none
  tile_layout:      z.enum(["featured", "uniform"]).optional(), // categories: big card, or all tiles alike
  tile_background:  z.enum(["white", "light"]).optional(),      // categories: the ordinary tiles' background
  show_all_tile:    z.boolean().optional(),      // categories: the "All categories" tile
  surface:          surfaceField,                // newsletter: the card's background
  chips: z.array(z.object({
    label:     z.string().optional(),
    image_url: imageField,
    href:      internalPathField,
  })).optional(),                                // featured: overrides the automatic filter chips
  show_chips_mobile: z.boolean().optional(),    // featured: those chips on phones
  chips_style: z.enum(CHIPS_STYLES).optional(), // featured: icons, names, brand logos or hidden
  // Not imageField here — imageField allows "" (the reset sentinel for a single
  // persistent field), which inside a list would let a valid-but-image-less slide
  // object reach the DB if something ever PATCHed this route directly, bypassing the
  // Builder's own row filter. A hero slide has no fallback content, so an empty image
  // isn't a "use the default" case, it's just not a slide.
  slides: z.array(z.object({
    layout:               z.enum(["split", "full"]).optional(),
    desktop_image_url: z.string().refine(isRenderableImage, "Image host not allowed — use an uploaded image or an images.unsplash.com URL"),
    // mobile_image_url DOES use imageField's "" shape — unlike desktop_image_url, "" here
    // is a legitimate "no mobile-specific image, fall back to desktop" choice, not a
    // slide with nothing to render.
    mobile_image_url:     imageField,
    desktop_aspect_ratio: z.enum(["wide-banner", "standard-cinema", "compact-strip"]).optional(),
    mobile_aspect_ratio:  z.enum(["square", "portrait", "compact"]).optional(),
    href:                 internalPathField,
    eyebrow_ar:           heroText("eyebrow"),
    eyebrow_en:           heroText("eyebrow"),
    heading_ar:           heroText("heading"),
    heading_en:           heroText("heading"),
    description_ar:       heroText("description"),
    description_en:       heroText("description"),
    cta_label_ar:         heroText("cta_label"),
    cta_label_en:         heroText("cta_label"),
    cta_href:             internalPathField,
    standard_bg:          z.enum(["white", "light"]).optional(),
    neon_bg:              z.enum(["signal", "volt", "soft"]).optional(),
  })).optional(),                                // hero: overrides the built-in slides
  hero_variant:     z.enum(["standard", "neon"]).optional(),    // hero: unset ⇒ "standard"
  cards:            z.array(PromoSchema).max(MAX_PROMO_CARDS).optional(),
  banner:           PromoSchema.optional(),
  stories:          z.array(StorySchema).max(MAX_STORIES).optional(),
  title_ar:         storyText("title"),
  title_en:         storyText("title"),
});

// Delivery-fee rules. `fee` is the base charge; `free_over` the subtotal at which
// delivery becomes free (threshold mode); `governorates` overrides `fee` for named
// governorates. create_cod_order() recomputes the authoritative figure from the
// same shape — see migration 0007.
const DeliverySchema = z.object({
  mode:      z.enum(["free", "threshold", "flat"]),
  fee:       z.number().nonnegative().max(100000),
  free_over: z.number().nonnegative().max(10000000),
  governorates: z
    .array(z.object({ name: z.string().min(1).max(60), fee: z.number().nonnegative().max(100000) }))
    .max(30)
    .default([]),
});

const UpdateConfigSchema = z.object({
  theme:    ThemeSchema.optional(),
  layout:   z.array(SectionSchema).optional(),
  delivery: DeliverySchema.optional(),
  // Default warranty in months (migration 0011). The Builder sends it only once the
  // column exists; null clears the default.
  warranty_months: z.number().int().min(1).max(120).nullable().optional(),
});

function apiError(msg: string, status = 400, details?: unknown) {
  return NextResponse.json({ error: msg, details }, { status });
}

// ── GET /api/admin/store-config ───────────────────────────────────────────────
export async function GET(req: NextRequest) {
  const rl = rateLimit(`config:read:${getClientIp(req)}`, RL_READ);
  if (!rl.success) return NextResponse.json({ error: "Too many requests" }, { status: 429, headers: rateLimitHeaders(rl) });

  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  const { supabase } = auth;

  const { data, error } = await supabase
    .from("store_configuration")
    .select("*")
    .eq("id", 1)
    .single();

  if (error) return apiError(error.message, 500);
  return NextResponse.json({ data });
}

// ── PATCH /api/admin/store-config ─────────────────────────────────────────────
export async function PATCH(req: NextRequest) {
  const rl = rateLimit(`config:write:${getClientIp(req)}`, RL_WRITE);
  if (!rl.success) return NextResponse.json({ error: "Too many requests" }, { status: 429, headers: rateLimitHeaders(rl) });

  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  const { supabase } = auth;

  let body: unknown;
  try { body = await req.json(); } catch { return apiError("Invalid JSON"); }

  const parsed = UpdateConfigSchema.safeParse(body);
  if (!parsed.success) return apiError("Validation failed", 422, parsed.error.flatten());

  // Use update without .single() to avoid "coerce to single object" error
  const { error } = await supabase
    .from("store_configuration")
    .update(parsed.data)
    .eq("id", 1);

  if (error) return apiError(error.message, 500);

  // getStoreConfig() (lib/store-config.ts) caches this row under cacheTag("store-config")
  // with cacheLife("minutes") — without this, a Builder save would take up to a few
  // minutes to reach the homepage instead of showing immediately after "Saved ✓".
  // { expire: 0 } (not the bare/deprecated single-arg form, and not profile "max" —
  // "max" only marks the tag stale-while-revalidate, so the *next* request still shows
  // the old value) is what the Next 16 docs call out for a Route Handler that needs the
  // very next request to see fresh data, which is exactly the Builder's save-then-reload flow.
  revalidateTag("store-config", { expire: 0 });

  // Re-fetch the updated row to return it
  const { data, error: fetchError } = await supabase
    .from("store_configuration")
    .select("*")
    .eq("id", 1)
    .single();

  if (fetchError) return apiError(fetchError.message, 500);
  return NextResponse.json({ data });
}
