# Task: Add to Cart colours and the two hero styles

Project: `D:\level X\tekdom` (Next.js 16, React 19, Tailwind v4, oklch tokens in `app/globals.css`, next-intl, Storefront Builder).
Follow the project's CLAUDE.md (Context7 for library docs, oklch colours, no `middleware.ts`).

The brand owner approved these two decisions on 15 Dec 2026. They are not open to reinterpretation:

1. The Add to Cart button is Graphite at rest and turns **Signal Neon on hover**.
2. The home hero has **two styles**, Standard (light) and Neon, chosen by the owner in the dashboard.

Where an older instruction file (`LEVELX-Claude-Code-Color-Update.md`, `LEVELX-Claude-Code-Dashboard-Options.md`) or an older code comment disagrees with this file, this file wins.

## 0. Before you change anything

1. Run `git status`. The working tree may hold uncommitted work from earlier sessions. **Never stash, reset, check out over or discard it.** If it is not clean, stop and ask the owner whether to commit it first as a snapshot. Then create the branch `brand-cart-hero`.
2. Inspect, then report in one short list before editing:
   - every Add to Cart control: `grep -rn "addItem(\|addToCart" components app --include=*.tsx`. Known today: `components/plp/product-card.tsx` (used by grids and carousels) and `components/pdp/product-panel.tsx`. Report any others you find (quick view, sticky bar, add-ons, cart drawer) and apply section 1 to each.
   - the hero: `components/home/hero-slider.tsx`, `HeroSlideOverride` and `PageSection` in `lib/store-config.ts`, the `slides` Zod schema in `app/api/admin/store-config/route.ts`, the hero editor in `components/admin/section-content-editor.tsx`, and the `hero:` line in `app/[locale]/page.tsx`.
3. Check the neon tokens in `app/globals.css`. If `--color-accent-lime` is still `#E6FF00`, change these three values first (section 1b of the colour file). Keep the variable names:

| Token | Value | Hex |
|---|---|---|
| `--color-accent-lime` | `oklch(0.892 0.214 123.2)` | `#C1F11D` |
| `--color-accent-lime-hover` | `oklch(0.839 0.200 123.2)` | `#B2DE1F` |
| `--color-accent-lime-active` | `oklch(0.792 0.195 123.4)` | `#A3CE00` |
| `--color-campaign-volt` (new if missing) | `oklch(0.949 0.218 116.7)` | `#E6FF00` |
| `--color-campaign-soft` (new if missing) | `oklch(0.937 0.148 117.1)` | `#E3F77E` |

Reuse existing components and tokens. Do not change unrelated layouts, typography, spacing, copy or business logic.

## 1. Add to Cart button: one look everywhere

### States (exact)

| State | Background | Text and icon | Notes |
|---|---|---|---|
| Default | `#121416` Graphite (`--color-action`) | `#FFFFFF` | 18.5 : 1 |
| Hover | `#C1F11D` Signal Neon (`--color-accent-lime`) | `#121416` (`--color-text-on-lime`) | 14.0 : 1 |
| Keyboard focus | same as hover | same as hover | plus a 2px Graphite ring with a 2px offset |
| Active (pressed) | `#A3CE00` (`--color-accent-lime-active`) | `#121416` | 10.0 : 1. On touch screens this is the state a tap shows |
| Disabled / out of stock | `#E8E9EC` (`--color-bg-card-alt`) | `#4A4E58` (`--color-text-muted`) | no opacity fade; `cursor-not-allowed`; no hover change |
| Added (2 s after a click) | unchanged | label becomes check icon + "Added" / «تمت الإضافة» | keep today's behaviour |

Interaction:

- `transition-colors duration-200 ease-out` (today it is 150 ms).
- No glow, no box-shadow, no coloured shadow, no gradient, no scale on hover. Keep the existing `active:scale-[0.99]` on the product page only, because it is already there.
- Icons use `currentColor`, so they follow the text colour in every state.
- Tailwind v4 applies `hover:` only on devices that can hover, so phones never get a stuck neon button.

### Build it once

1. In `lib/surfaces.ts`:
   - Set `CART_BUTTON_VARS` to a single style with six values: rest background and text, hover background and text, active background and text. Use the tokens above.
   - `cartButtonStyle()` returns `"two"` for every saved value. Old saves of `"ink"` or `"lime"` must still load without errors.
   - Update the comment: the colours are an owner decision of 15 Dec 2026, not a dashboard choice.
2. In `buildThemeCSS()` (`lib/store-config.ts`), also write `--cart-btn-active-bg` and `--cart-btn-active-fg`.
3. Create `lib/cart-button.ts` exporting `CART_BUTTON_COLOURS`, the colour, state and focus classes only:

```ts
export const CART_BUTTON_COLOURS = [
  "transition-colors duration-200 ease-out shadow-none",
  "bg-[var(--cart-btn-bg,var(--color-action))] text-[var(--cart-btn-fg,var(--color-text-inverse))]",
  "enabled:hover:bg-[var(--cart-btn-hover-bg,var(--color-accent-lime))] enabled:hover:text-[var(--cart-btn-hover-fg,var(--color-text-on-lime))]",
  "enabled:focus-visible:bg-[var(--cart-btn-hover-bg,var(--color-accent-lime))] enabled:focus-visible:text-[var(--cart-btn-hover-fg,var(--color-text-on-lime))]",
  "enabled:active:bg-[var(--cart-btn-active-bg,var(--color-accent-lime-active))] enabled:active:text-[var(--cart-btn-active-fg,var(--color-text-on-lime))]",
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-graphite focus-visible:ring-offset-2 focus-visible:ring-offset-bg-primary",
  "disabled:cursor-not-allowed disabled:bg-bg-card-alt disabled:text-text-muted",
].join(" ");
```

4. In `product-card.tsx` and `product-panel.tsx`, replace the colour lines of the Add to Cart button with `CART_BUTTON_COLOURS`. Keep each file's own size, radius, padding and font classes. Remove `disabled:opacity-50` from these two buttons. Apply the same constant to any other Add to Cart control you found in step 0.
5. "Buy now" stays as it is: outlined, not neon.

### Dashboard

In `components/admin/theme-editor.tsx`, replace the two-option "Add-to-cart buttons" picker with a read-only card. It shows the Normal, Hover and Pressed samples side by side (Graphite / `#C1F11D` / `#A3CE00`) and the line: "Fixed by the brand owner: Graphite, Signal Neon on hover." Remove `CART_BUTTON_OPTIONS` and stop writing `cart_button` from this editor. Keep `cart_button` in the Zod schema so saved configs still validate.

## 2. Home hero: two styles, one content structure

### What the owner picks

A new setting on the `hero` section: `hero_variant?: "standard" | "neon"`. **Unset means `"standard"`.** Neon is never forced as the default.

| | Standard Premium | Signal Neon |
|---|---|---|
| Use for | everyday campaigns and product promotions | bold launches and sales campaigns |
| Slide background (per slide) | `white` (#FFFFFF with a 1px `#E8E9EC` border) or `light` (#F5F5F6, no border). Unset ⇒ `light` | `signal` (#C1F11D), `volt` (#E6FF00) or `soft` (#E3F77E). Unset ⇒ `signal` |
| Heading | Graphite `#121416` | Graphite `#121416` |
| Eyebrow and description | Steel `#2D3038` (12.1 : 1 on #F5F5F6) | Steel `#2D3038` (≥ 10.0 : 1 on all three) |
| Button | Graphite, white text, hover Steel `#2D3038`, Graphite focus ring | the same |
| Other neon on the first screen | one small neon accent allowed | none: the hero is the screen's neon surface |
| Corner radius, padding, grid | as today: 24px, `p-8 md:p-12`, `md:grid-cols-[1.1fr_1fr]` | the same |

Not offered: Ivory or cream (not in the LEVEL X palette), Graphite, gradients, shadows, images as the background behind text, any colour picker. Volt and Soft lime appear only as Neon-style slide backgrounds, never on buttons, badges or other sections.

### Content structure (the same in both styles)

Extend `HeroSlideOverride` in `lib/store-config.ts`. Every field is optional, so slides saved today keep working:

```ts
export type HeroVariant = "standard" | "neon";
export type HeroStandardBg = "white" | "light";
export type HeroNeonBg = "signal" | "volt" | "soft";

export interface HeroSlideOverride {
  // existing: layout, desktop_image_url, mobile_image_url, desktop_aspect_ratio, mobile_aspect_ratio, href
  eyebrow_ar?: string;  eyebrow_en?: string;       // short line above the heading
  heading_ar?: string;  heading_en?: string;
  description_ar?: string; description_en?: string;
  cta_label_ar?: string; cta_label_en?: string;
  cta_href?: string;                               // internal path; unset ⇒ href ⇒ "/products"
  standard_bg?: HeroStandardBg;                    // used when hero_variant is "standard"
  neon_bg?: HeroNeonBg;                            // used when hero_variant is "neon"
}
// PageSection: hero_variant?: HeroVariant;        // `hero` section only
```

Each slide keeps both background choices, so switching styles never loses a setting.

Text fallback, per field and per locale: a slide's own text, otherwise the site copy in `messages/*.json` under `hero` (`tag`, `title`, `subtitle`, `cta`). The built-in `DEFAULT_SLIDES` use the site copy.

Validation (`app/api/admin/store-config/route.ts`): add the fields to the `slides` object and `hero_variant: z.enum(["standard","neon"]).optional()` to the section. Limits: eyebrow 40 characters, heading 60, description 140, button label 24. `cta_href` uses the same internal-path regex as `href`.

### Rendering (`components/home/hero-slider.tsx`)

- Accept `variant` from `app/[locale]/page.tsx`: `<HeroSlider locale={locale} slides={section.slides} variant={section.hero_variant} asH1 />`.
- Each **split** slide becomes its own layer, like the full slides today: its background, its copy, its button and its image crossfade together. Drop the single shared lime block. Keep the existing layer mechanism (`layerClass`, active slide in flow, others stacked and `inert`).
- **Full** slides (image only) look the same in both styles.
- Background classes: `standard` → `bg-bg-primary border border-border-subtle` or `bg-bg-card`; `neon` → `bg-accent-lime`, `bg-campaign-volt` or `bg-campaign-soft`. Text stays `text-text-on-lime` / `text-text-primary` (both Graphite).
- Heading semantics: when `asH1`, render one visually hidden `<h1>` with the site title (`t("title")`). Each slide's heading is an `<h2>`. Inactive slides stay `aria-hidden` and `inert`.
- Keep everything that works today: 5 s autoplay, pause on hover, dots and arrows, desktop and mobile images, aspect-ratio presets, per-slide link, eager first image with `fetchPriority="high"`, RTL mirroring. Eyebrow keeps the Latin-only mono uppercase (`ltr:` classes); Arabic uses the body face.
- Update the header comment of the file to describe the two styles. Remove the note that the lime block is fixed.

### Dashboard (`components/admin/section-content-editor.tsx`, hero section)

1. At the top of the hero editor, a **Hero style** picker using the existing `SurfacePicker` pattern, with a small sample in each option:

| value | label | hint |
|---|---|---|
| `standard` | Standard | Everyday campaigns and product promotions. Recommended default |
| `neon` | Signal Neon | Bold campaigns. Nothing else neon on the first screen |

2. In each **split** slide row, add the fields: Eyebrow, Heading, Description and Button text, each as an Arabic and an English input side by side (Arabic input `dir="rtl"`), then Button link. Show a live character count against the limits. Leave a field empty to use the site's default text, and say so in a hint.
3. Each split slide row shows a **Background** `ChoicePicker` for the selected style only: White / Light grey, or Signal Neon / Volt / Soft lime, each with a colour sample. The other style's value stays saved.
4. **Full** slide rows keep today's fields only (images, ratios, link), with the existing note that any words belong in the image.
5. Save through the existing save path (`patch.slides`, plus `patch.hero_variant`). Switching style is a dashboard change only: no code change, no redeploy.

## 3. Neon budget rule (replaces "one neon element per viewport")

- **Static neon surfaces:** at most one per viewport, and at most one large neon block per page. A static neon surface is neon that shows without interaction: a Neon-style hero, a neon featured badge, a neon tile, a neon newsletter.
- **Not counted:** the logo's neon core (always present), interaction states (Add to Cart hover, focus and pressed; text selection), and neon text on Graphite badges.
- With the **Neon** hero, the hero is the first screen's neon surface: the featured category tile, badges and chips in that viewport stay Graphite or grey. The newsletter's Neon option must not be used at the same time.
- With the **Standard** hero, the page has no large neon block unless the owner picks one campaign section (for example the newsletter's Neon option).
- Never show Volt and Soft lime on the same screen.

Put this rule in the comment at the top of `lib/surfaces.ts`, replacing the "one-neon-moment" wording, so later work follows it.

## 4. Test, then report

Test each item in `/ar` (RTL) and `/en` (LTR), at 1440 px and at 375 px:

1. Add to Cart on a product card (home bestsellers, category page) and on the product page: rest Graphite; hover neon with Graphite text and icon; Tab key shows neon plus the Graphite ring; pressed `#A3CE00`; out of stock light grey with muted text and no hover; "Added" for 2 s. No shadow or glow in any state.
2. Hero, Standard style: with no Builder slides (site copy), then with two Builder slides, one `white` and one `light`, each with its own Arabic and English text and button.
3. Hero, Neon style: three slides set to Signal Neon, Volt and Soft lime. Text and buttons stay Graphite and white.
4. Switch between the two styles in the dashboard, save, reload: the content and each slide's other background are unchanged.
5. Mixed split and full slides still rotate, pause on hover, and keep correct heights. Keyboard focus never lands on a hidden slide.
6. With the Neon hero, nothing else neon-filled is visible in the first viewport.
7. `npm run lint` and `npm run build` pass.

Commit after each of sections 1, 2 and 3. Then write a short report **in Arabic** for the owner:

- the Add to Cart controls found and changed;
- files changed, per section;
- how to switch the hero style and edit a slide (three or four plain steps);
- every judgement call you made, and anything you could not test.
