# Task 2: brand-safe style options in the Storefront Builder dashboard

Run this **after** `LEVELX-Claude-Code-Color-Update.md` (it uses the tokens that file adds: `--color-brand-graphite`, `--color-badge`, `--color-on-badge`, `--color-status-*`).

Project: `D:\level X\tekdom`. Follow the project's CLAUDE.md.

## Principle

The dashboard may offer **fixed, named style choices**, never free colour pickers. Every choice must stay inside the LEVEL X palette:

- **Core:** Graphite #121416, White, Steel #2D3038, Signal Neon #C1F11D.
- **Campaign accents (large backgrounds only):** Volt #E6FF00, Soft lime #E3F77E.
- **Neutral greys:** #F5F5F6, #E8E9EC, #C9CCD2, #4A4E58.

The project already does this for the product-card "Add to cart" button (`CartButtonStyle` in `lib/store-config.ts`, `CART_BUTTON_OPTIONS` in `components/admin/theme-editor.tsx`). Follow that same pattern.

## 1. Newsletter section: background choice

### Data (`lib/store-config.ts`)

```ts
/** Background style for sections that offer one (newsletter for now). Fixed choices,
    not free colours, so every option stays inside the LEVEL X palette. */
export type SectionSurface = "graphite" | "light" | "lime";
```

Add it to `PageSection`:

```ts
  /** `newsletter` section: background style. Unset ⇒ "graphite". */
  surface?: SectionSurface;
```

Keep old saved configs working: an unset value means `"graphite"`.

### Storefront (`components/home/newsletter.tsx`)

Accept a `surface` prop, passed from `SECTION_REGISTRY` in `app/[locale]/page.tsx` as `section.surface`. Render one of three styles. Layout, copy, radius and spacing stay as they are now.

| Element | `graphite` (default) | `light` | `lime` |
|---|---|---|---|
| Card background | `bg-brand-graphite` (#121416) | `bg-bg-panel` (#F5F5F6) | `bg-accent-lime` (#C1F11D) |
| Heading | white | `text-text-primary` | `text-text-on-lime` |
| Sub text | `#C9CCD2` (11.5 : 1 on graphite) | `text-text-muted` | `text-text-on-lime/75` (current) |
| Email field | white field, Graphite text | white field, `border-border-strong` | white field (current) |
| Sign-up button | neon fill `bg-accent-lime`, Graphite text, hover `bg-accent-lime-hover` | `bg-action`, white text | `bg-action`, white text (current) |
| "Learn more" link | `#C9CCD2` | `text-text-muted` | `text-text-on-lime` |
| Focus ring | white (on graphite) | Graphite | Graphite |

Keep the existing comment style: one short comment above each branch saying which option it is.

### Dashboard (`components/admin/section-content-editor.tsx`)

For the `newsletter` section, add a three-way picker using the existing `ChoicePicker` component, with a small colour sample in each option as `CartButtonSample` does:

| value | label | hint |
|---|---|---|
| `graphite` | Graphite | Recommended. The page's dark brand moment |
| `light` | Light grey | Quiet, for a calm page |
| `lime` | Neon | Campaigns only. Not with a Neon-style hero |

- Save it with the rest of the section the same way `tile_shape` is saved (`section-manager.tsx`).
- When `lime` is selected, show one line of helper text under the picker: "Two neon blocks on one page weaken both. Use for a short campaign." This is a notice only; do not block the choice.

## 1b. Category tiles section (home bento)

### Featured tile: background choice

Add `featured_surface?: SectionSurface` to `PageSection` for the `categories` section. Unset means `"graphite"`. Offer it in the dashboard with the same `ChoicePicker`:

| value | label | hint |
|---|---|---|
| `graphite` | Graphite | Recommended. The product stands out on Graphite |
| `light` | Light grey | Same as the other tiles, only bigger |
| `lime` | Neon | Campaigns only. Not with a Neon-style hero |

Render the tile by choice:

- **graphite:** `bg-brand-graphite`, white title and sub text (#C9CCD2), "FEATURED" badge neon with Graphite text.
- **light:** `bg-bg-card`, Graphite text, Graphite badge with white text.
- **lime:** `bg-accent-lime`, Graphite text, Graphite badge with white text.

When `lime` is selected, show the same notice as the newsletter ("Two neon blocks on one page weaken both").

### Fixes in the same section

- **Wrong labels.** Three tiles currently read "Car Accessories": the featured tile, the PC/gaming collage tile and the power-bank tile, and "Computer Accessories" is missing. Find where tile labels come from (a Builder tile override or a fallback), make each tile show its own category's name in the page language, and never fall back to another tile's label. Report what caused it.
- **Sub line** (e.g. "Below EGP 1000"): show it on every tile or on none. Add a section-level toggle, and leave a tile without its own sub text blank rather than half the tiles having one.
- **"All categories" tile:** it is empty today. Fill it with the brand dot-matrix X: round dots on a square grid, dot diameter two-thirds of the spacing, unlit dots `#E8E9EC`, lit dots Graphite, one neon dot only when the tile sits on Graphite. Keep the title, sub line and arrow.
- **Tile images:**
  - Each tile shows one product cut out on a transparent background (PNG/WebP), at a similar size and angle across all tiles.
  - No rectangular photos with their own background box, and no busy multi-product collages.
  - No `mix-blend-*` or colour filters on product images. The featured image currently looks tinted lime; remove whatever causes it.
  - Images are content the owner supplies. Add a short note in the dashboard tile editor: "Use a cut-out product image, transparent background".
- **Corner radius:** tiles and large cards use 12px (`rounded-xl`), not 24px. Badges and pills keep full rounding.

## 1c. Hero slide background

**Replaced on 15 Dec 2026.** The hero now has two styles, Standard and Neon, with a background per slide. Build it from `LEVELX-Claude-Code-Cart-and-Hero.md`, section 2, not from this section.

## 2. Badges on product images

In `components/pdp/gallery.tsx` (the lime "Bestseller" badge) and anywhere product cards show "Bestseller" / «الأكثر مبيعاً», "New" or discount badges, use the `DiscountBadge`-style component from Task 1 (or a sibling `ProductBadge`) with two variants:

- `default`: Graphite fill, neon text (`bg-badge text-on-badge`). Use it everywhere in grids, carousels and product cards.
- `featured`: neon fill, Graphite text. Use it for one featured product per page only. On a white product photo, add a 2px Graphite ring.

Add a section-level choice only if the featured section already has settings. Otherwise keep `default` everywhere.

## 3. "Add to cart" button

**Replaced on 15 Dec 2026.** The owner fixed the button's colours: Graphite at rest, Signal Neon on hover. Build it from `LEVELX-Claude-Code-Cart-and-Hero.md`, section 1. That section also removes the dashboard's colour choice for this button.

## 4. Update the palette shown in the dashboard (`theme-editor.tsx`, `PALETTE`)

Replace the list so the dashboard documents the real palette:

| name | hex | role |
|---|---|---|
| White | #FFFFFF | Page, header, cards |
| Light grey | #F5F5F6 | Section panels, service rows, pill tabs |
| Border grey | #E8E9EC | Dividers, card hover |
| Graphite | #121416 | Text, buttons, badges, dark sections |
| Steel | #2D3038 | Body text, hover |
| Muted | #4A4E58 | Labels and metadata |
| Neon | #C1F11D | Logo core, Neon-style hero, Add to Cart hover, one featured badge |
| Campaign accents | #E6FF00 · #E3F77E | Neon-style hero slides only |
| Status | #1E7A46 · #B45309 · #C42B2B | In stock, low stock, errors (small text only) |

Remove "Deal mint", "Deal green", "Lilac" and "Info blue".

## 5. Close the other free-colour doors

These settings accept any hex today, which lets off-palette colours back in:

- `tile_accent_color`, `tile_text_color` and each tile's `accent_color` (categories section)
- `DEFAULT_CONFIG.theme.accent` is `#F5A623` (orange)

Change them as follows:

- **`tile_text_color`:** a choice of `white` / `graphite` only.
- **`tile_accent_color` and per-tile `accent_color`:** a choice of `graphite` / `light` / `neon`. Neon is allowed for one tile only; show a notice if more than one tile is set to neon.
- **`DEFAULT_CONFIG.theme.accent`:** set it to `#C1F11D`.
- **Saved hex values:** map them to the nearest allowed choice on read (dark → graphite, light → light, anything yellow-green → neon). Do not write back until the admin saves.

## 6. Also fix while here

- **Chat button** (`components/chat/chat-widget.tsx`): `bg-brand-graphite`, white icon, hover `bg-brand-steel`. Remove the purple shadow; use no shadow, or `0 8px 24px -6px rgb(18 20 22 / 0.25)`.
- **Bestsellers section background** (`components/home/bestsellers-carousel.tsx`): replace `bg-[#F5F5F7]` with `bg-bg-panel`.
- **Model codes and Latin brand names inside Arabic product names:** wrap them in `<bdi>` (or render the name with `unicode-bidi: plaintext`) so brackets and hyphens do not flip, e.g. `(20077-A)` currently renders as `20077-A)`.

## Check before finishing

1. In the dashboard, switch the newsletter between all three styles, save, and check `/ar` and `/en` at desktop and 375 px width.
2. No lime text, border or icon on white or light grey anywhere.
3. A home page shows at most one large neon block (the hero, only in its Neon style). The featured category tile is Graphite and every category tile shows its own correct name.
4. `npm run lint` and `npm run build` pass.
5. List the files changed and any saved config values you had to map.
