# Task: align the LevelX website colours with the LEVEL X brand system

Project: `D:\level X\tekdom` (Next.js 16, Tailwind v4, oklch tokens in `app/globals.css`).
Follow the project's own CLAUDE.md rules (Context7 for library docs, oklch colours, no `middleware.ts`).

## Goal

The site stays **light** (white and light grey surfaces). Remove the colours borrowed from Back Market — mint and green, lilac and purple, info blue, sale red, cream and the per-category rainbow — and use only the LEVEL X palette:

- **Core:** Graphite `#121416`, White `#FFFFFF`, Steel `#2D3038`, Signal Neon `#C1F11D`. The neon changed from `#E6FF00` to `#C1F11D` by owner decision on 15 Dec 2026.
- **Campaign accents:** Volt `#E6FF00` and Soft lime `#E3F77E`. Only as large campaign backgrounds, never in UI components (section 1b).
- **Neutral greys:** for surfaces, borders and secondary text.
- **Three status colours:** for small text and icons only.

Do **not** change in this task:

- the hero's position and layout
- fonts, layout, spacing or copy
- the hero's background (the hero's two styles, Standard and Neon, are built in `LEVELX-Claude-Code-Cart-and-Hero.md`)

## Colour rules (apply everywhere)

1. **Neon `#C1F11D`.**
   - It is used only as a **fill with Graphite text on it**, or as **text and icons on a Graphite fill**.
   - It is never text, a border, an icon or a thin line on white or light grey: there it has 1.3 : 1 contrast and disappears.
2. **One static neon surface per screen.**
   - A static neon surface is a neon fill that shows without any interaction: a Neon-style hero, a neon featured badge, a neon tile.
   - At most one per viewport, and at most one large neon block per page.
   - Not counted: the logo's neon core (always there), interaction states (the Add to Cart hover, focus and pressed states, text selection) and neon text on Graphite badges.
   - When the hero uses the Neon style, nothing else neon-filled may appear in the hero's viewport: no badges, no featured card, no chips.
3. **Primary buttons on light surfaces.** Graphite fill, white text. On Graphite surfaces the primary button may be neon with Graphite text.
4. **Status colours.**
   - Success, warning and danger are for short text and small icons only: "In stock", "Only 1 left", "Out of stock", errors.
   - They are never section backgrounds, buttons or decorative accents.
5. **No gradients, no coloured shadows.** Use no colours outside the tokens below.

## 1. Replace the tokens in `app/globals.css` (`@theme static`)

Keep the variable names so existing classes keep working. Change only the values as listed, and update each hex comment. Every value below is checked for contrast.

| Token | New value | Hex | Notes |
|---|---|---|---|
| `--color-bg-primary` | `oklch(1 0 0)` | #FFFFFF | unchanged |
| `--color-bg-card` | `oklch(0.970 0 0)` | #F5F5F6 | cards, pill tabs |
| `--color-bg-card-alt` | `oklch(0.934 0.004 271.4)` | #E8E9EC | card hover |
| `--color-bg-panel` | `oklch(0.970 0 0)` | #F5F5F6 | section panels |
| `--color-bg-cream` | `var(--color-bg-panel)` | — | cream removed |
| `--color-text-primary` | `oklch(0.190 0.005 248.1)` | #121416 | Graphite (was #110F15) |
| `--color-text-secondary` | `oklch(0.309 0.015 269.2)` | #2D3038 | Steel, 13.2 : 1 on white |
| `--color-text-muted` | `oklch(0.424 0.017 268.3)` | #4A4E58 | 8.3 : 1 on white, 7.6 : 1 on #F5F5F6 |
| `--color-text-on-lime` | `oklch(0.190 0.005 248.1)` | #121416 | |
| `--color-border-subtle` | `oklch(0.934 0.004 271.4)` | #E8E9EC | |
| `--color-border-strong` | `oklch(0.845 0.009 264.5)` | #C9CCD2 | |
| `--color-border-active` | `oklch(0.190 0.005 248.1)` | #121416 | |
| `--color-action` | `oklch(0.190 0.005 248.1)` | #121416 | |
| `--color-action-hover` | `oklch(0.309 0.015 269.2)` | #2D3038 | |
| `--color-action-soft` | `oklch(0.970 0 0)` | #F5F5F6 | |
| `--color-info` | `oklch(0.970 0 0)` | #F5F5F6 | warranty, returns and delivery rows become light grey |
| `--color-sale` | `oklch(0.190 0.005 248.1)` | #121416 | header "Deals" link becomes Graphite, semibold |
| `--color-promo` | `oklch(0.424 0.017 268.3)` | #4A4E58 | "Deals" eyebrow |
| `--color-assist` | `oklch(0.190 0.005 248.1)` | #121416 | chat button fill |
| `--color-assist-hover` | `oklch(0.309 0.015 269.2)` | #2D3038 | |
| `--color-assist-ink` | `oklch(1 0 0)` | #FFFFFF | chat icon |
| `--color-lilac` | `oklch(0.190 0.005 248.1)` | #121416 | selected filter chip fill |
| `--color-lilac-ink` | `oklch(1 0 0)` | #FFFFFF | text on the selected chip |
| `--color-lilac-soft` | `oklch(0.970 0 0)` | #F5F5F6 | selected option fill (keep its 2px Graphite outline) |

Add these new tokens:

```css
  /* ── Brand core ── */
  --color-brand-graphite: oklch(0.190 0.005 248.1);  /* #121416 */
  --color-brand-steel:    oklch(0.309 0.015 269.2);  /* #2D3038 */

  /* ── Status: text and small icons only ── */
  --color-status-success: oklch(0.514 0.117 153.6);  /* #1E7A46  5.35 : 1 on white */
  --color-status-warning: oklch(0.555 0.146 49.0);   /* #B45309  5.02 : 1 on white */
  --color-status-danger:  oklch(0.538 0.189 26.4);   /* #C42B2B  5.63 : 1 on white */

  /* ── Discount badge ── */
  --color-badge:          oklch(0.190 0.005 248.1);  /* #121416  default badge fill */
  --color-on-badge:       oklch(0.892 0.214 123.2);  /* #C1F11D  badge text on Graphite */
```

Set `--color-success: var(--color-status-success);`.

## 1b. Change the neon itself (owner decision, 15 Dec 2026)

Replace the lime tokens in `app/globals.css`, and update the hex comment beside each one:

| Token | New value | Hex | Black text on it |
|---|---|---|---|
| `--color-accent-lime` | `oklch(0.892 0.214 123.2)` | #C1F11D | 14.0 : 1 |
| `--color-accent-lime-hover` | `oklch(0.839 0.200 123.2)` | #B2DE1F | 11.7 : 1 |
| `--color-accent-lime-active` | `oklch(0.792 0.195 123.4)` | #A3CE00 | 10.0 : 1 |

`--color-brand-volt` and the logo's diamond follow `--color-accent-lime`, so the logo core becomes #C1F11D too.

Add two campaign tokens. They are **not** for components: only for a campaign hero slide or campaign banner background, with Graphite text, and never on the same screen as each other or as a large `--color-accent-lime` area.

```css
  /* ── Campaign accents: large campaign backgrounds only ── */
  --color-campaign-volt: oklch(0.949 0.218 116.7);  /* #E6FF00 */
  --color-campaign-soft: oklch(0.937 0.148 117.1);  /* #E3F77E */
```

Then search the code for hard-coded `#E6FF00`, `#D4EB00` and `#C2D600` (`grep -rni "E6FF00\|D4EB00\|C2D600" components app lib`) and replace each with the lime token by role. The admin colour samples in `theme-editor.tsx` count too.

## 2. Retire the "deal" greens (needs a usage audit)

`--color-deal`, `--color-deal-soft` and `--color-deal-ink` are used in about 32 places with different roles, so a value swap would break contrast. First list every usage (`grep -rn "deal" components app lib`), then remap each one **by role**:

| Current use | Becomes |
|---|---|
| Deal / "save" badge fill (`bg-deal`) | `bg-badge` with `text-on-badge` (Graphite pill or circle, neon text) |
| Text on deal fills (`text-deal-ink` on `bg-deal`) | `text-on-badge` |
| Discounted price text | `text-text-primary`, bold. The old price stays `text-text-muted` with line-through |
| "In stock" text or icon | `text-status-success` |
| In-stock pill fill (`bg-deal-soft`) | `bg-bg-card` with `text-status-success` |

When every usage is moved, delete `--color-deal`, `--color-deal-soft` and `--color-deal-ink`.

**Discount badge component.** Create one reusable component, for example `components/ui/discount-badge.tsx`, and use it everywhere a discount shows:

- `variant="default"`: Graphite circle or pill, neon text such as `−20%`. Use it on product cards, lists and the product page.
- `variant="featured"`: neon fill, Graphite text. Use it for a single featured offer only, never in a grid. When it sits on a white product photo, add a 2px Graphite ring.

## 3. Remove the per-category rainbow

Delete the `--color-cat-*` tokens (16 lines). In `/categories` and anywhere else they are used, show categories with neutral tiles: `bg-bg-card` and Graphite text and icons. Categories are told apart by name, image and icon, not by colour.

## 4. Replace hard-coded colours in components

Search `components/` and `app/` for hex values (`grep -rnoE "#[0-9A-Fa-f]{6}" components app`) and replace them with tokens:

| Hard-coded | Replace with |
|---|---|
| `#00A699` (old mint, ~10 uses) | `--color-action` or `text-status-success`, by role |
| `#6E6E73` (~11 uses) | `text-text-muted` |
| `#F5F5F7`, `#F0F0F0` | `bg-bg-card` |
| `#E8E8ED`, `#D1D1D6`, `#D2D2D7` | `border-border-subtle` / `border-border-strong` |
| `#110F15` | `text-text-primary` / `bg-action` |
| `#F59E0B` | `text-status-warning` |

Leave Google's brand colours in the Google sign-in icon (`#EA4335`, `#4285F4`, `#FBBC05`, `#34A853`) unchanged. Chart colours in `components/admin/*` are out of scope unless they use the colours removed above.

## 5. Specific sections

- **Newsletter section (home):** the mint panel and green button go.
  - Make the panel `bg-brand-graphite` with white heading and body text.
  - The highlighted amount ("100 EGP off") stays white and bold.
  - Make the button neon with Graphite text. This is the page's one dark brand moment.
  - The email input gets a white field with Graphite text.
- **Product page service rows** (warranty, returns, delivery): `bg-bg-card` with Graphite icons and text.
- **"Only N left in stock":** `text-status-warning`.
- **Chat button:** Graphite circle, white icon, `hover:bg-assist-hover`.
- **Selected filter chips:** Graphite fill, white text.
- **Focus ring:** keep it Graphite (already correct).

## 5b. Highlight components: Graphite + neon only

Anything that must catch the eye (coupon, savings, offer, active icon, assistant button) uses **Graphite with neon on it**. Never use lilac, purple, light blue, mint or pink, not even for one small icon or badge.

| Component | Style |
|---|---|
| Coupon / promo code | Graphite card, ticket icon in neon, white title, code in a 1px dashed neon box with neon text (`dir="ltr"` for the code) |
| Savings pill ("Save X EGP" / «وفّر X ج.م») | Graphite pill, neon text, beside the price; old price `text-text-muted` line-through |
| "Deals available" row on the product page | `bg-bg-card` row, Graphite tag icon and text, small Graphite badge with neon text «عرض» / "Deal" |
| Icon button, default | 1px `border-border-strong`, Graphite icon |
| Icon button, active (wishlist saved, filter on) | Graphite fill, neon icon |
| Assistant / chat button ("Ask me" / «اسألني») | Graphite pill, white label, sparkles icon in neon |

Exceptions, kept in their own colours: product photos, and third-party logos (Klarna, Paymob, InstaPay, Visa, Mastercard, Google). Blue and purple are allowed there only.

## 6. Home page colour balance (the rule every section follows)

By area of the whole home page:

| Colour | Share | Where |
|---|---|---|
| White | ~60–65% | page, header, footer, product cards |
| Light greys (#F5F5F6, #E8E9EC) | ~20–25% | section panels, grey tiles, service rows |
| Graphite / black | ~10% | text, buttons, badges, **one** dark section (the newsletter) |
| Neon | ≤ 5% | at most **one** large block (the hero in its Neon style), plus small touches |

Rules:

- **At most one large neon block per page:** the hero when it uses the Neon style. With the Standard style the page has no large neon block.
- **Small neon touches only:** the logo core, the Add to Cart hover, focus and pressed states, one featured badge, and neon text on Graphite badges.
- **One static neon surface per screen.** The logo core and interaction states (hover, focus, pressed) do not count.
- **One large dark section per page:** the newsletter, in Graphite. The footer stays white or light grey.

Section order and surfaces, top to bottom:

1. **Header:** white.
2. **Hero:** Standard (white or light grey) or Neon, chosen in the dashboard.
3. **Category tiles:** light grey tiles, the featured tile Graphite.
4. **Bestsellers:** light grey panel, white cards.
5. **Brands:** white.
6. **Newsletter:** Graphite.
7. **Trust / service strip:** light grey.
8. **Footer:** white.

## 7. Product page (`components/pdp/*`)

The product page has **no large neon block**. Neon appears only as neon text on the Graphite discount or featured badge, and on button hover.

| Element | File / current | Change to |
|---|---|---|
| Discount tag next to the price | `product-panel.tsx`, `bg-deal text-deal-ink` | `bg-badge text-on-badge` (Graphite, neon text) |
| Discounted price | `text-deal-ink` | `text-text-primary`, bold; old price `text-text-muted` with line-through |
| "In stock" pill | `bg-accent-lime text-text-on-lime` + lime dot | `bg-bg-card text-status-success` with a `bg-status-success` dot. **No lime for stock.** |
| "Out of stock" pill | `bg-red-50 text-red-600`, `bg-red-500` dot | `bg-bg-card text-status-danger` with a `bg-status-danger` dot |
| "Only N left in stock" | `text-amber-700` | `text-status-warning` (same colour, now a token) |
| Add to cart, "added" state | `bg-success` (whole button turns green) | stays `bg-action`, the label changes to a check icon + "Added" / «تمت الإضافة» for 2 s |
| Add to cart, all states | `bg-text-primary hover:bg-text-secondary` | Graphite at rest, Signal Neon on hover and focus, `#A3CE00` pressed, light grey when disabled. Owner decision, 15 Dec 2026: build it exactly as in `LEVELX-Claude-Code-Cart-and-Hero.md`, section 1 |
| Buy now | 2px ink outline | keep |
| Selected variant option | `bg-lilac-soft` + 2px ink border | `bg-bg-card` + 2px `border-border-active` (via the token change) |
| Colour swatch fallback | `linear-gradient(135deg,#e8e8ed,#d1d1d6)` | flat `#E8E9EC` (no gradients) |
| Warranty / returns / delivery rows | `bg-info` (light blue), `rounded-xl` | `bg-bg-card`, Graphite icons and text |
| Gallery corner badge (e.g. "Bestseller") | `gallery.tsx`, `bg-accent-lime` | `ProductBadge` default (Graphite, neon text) |
| Gallery discount sticker | | `DiscountBadge` default (Graphite circle, neon text) |
| Smart add-ons image area | `smart-addons.tsx`, `bg-[#F5F5F7]` | `bg-bg-card` |
| Model codes and Latin names in Arabic text | | wrap in `<bdi>` so brackets do not flip |

Product images: the first image is always a clean white-background shot (existing catalogue rule). Never tint, blend or recolour product photos (no `mix-blend-*` on product images).

## 8. Policy copy (`messages/en.json`, `messages/ar.json`) — correct the wording

The site currently promises "30-day free returns" in several places. The owner's actual policy:

- **Returns:** 14 days for any reason, with the customer paying the return shipping. 30 days for defective items, with LevelX paying the return shipping.
- **Warranty:** 1 year in general, 2 years on some devices. The product page states the period for each product.

Find every string about returns, warranty and delivery (`grep -n "return\|warranty\|delivery\|إرجاع\|ضمان\|توصيل" messages/*.json`). Change returns and warranty to match the policy, for example:

| Key role | English | Arabic |
|---|---|---|
| Returns, title | 14-day returns | إرجاع خلال 14 يوم |
| Returns, sub line | 30 days for defective items | 30 يوم للمنتجات اللي فيها عيب |
| Warranty, title | Warranty on every device | ضمان على كل جهاز |
| Warranty, sub line | Period shown on each product | مدة الضمان مكتوبة في صفحة كل منتج |

- **Delivery** ("Free standard delivery", "Dispatched within 1–2 working days"): **do not change it.** List every delivery string in your report so the owner can confirm or correct it; the shipping company is not chosen yet.
- On the product page, show the product's own warranty period if the product data has one; otherwise use the generic line above.

## 9. Check before finishing

1. `grep -rn "deal\|lilac\|cat-\|bg-cream\|#00A699\|#6E6E73" components app lib` returns nothing outside comments, apart from the renamed tokens that are intentionally kept (`lilac` and `assist` names may stay).
2. No lime text, border or icon on a white or light-grey surface: `grep -rn "text-accent-lime\|border-accent-lime"`. Each hit must sit on a Graphite surface.
3. `npm run lint` and `npm run build` pass.
4. Check `/ar` and `/en` home, a category page, a product page, cart and checkout, at desktop and 375 px width.
5. On the product page, no large neon area. Lime appears only as badge text on Graphite and on button hover. No "30-day free returns" text remains anywhere.
6. With the default settings, the home page shows at most one large neon block (only when the hero uses the Neon style) and one large Graphite block (the newsletter).
7. List every file you changed, every place where a role was unclear and you made a judgement call, and every delivery string for the owner to confirm.

## Optional, separate commit: use the approved logo artwork

`components/layout/logo.tsx` currently redraws the X with different proportions and types "LEVEL X" in Space Grotesk. The brand rule is that the logo is artwork and never set in a font. Replace both with the master vector paths below, keeping the component's API (`tone`, `markOnly`, `className`) and the tone colours.

The colours by tone:

- **light:** Graphite arms and wordmark, neon core.
- **dark:** white arms and wordmark, neon core.
- **lime:** Graphite arms and wordmark, white core.

Symbol, `viewBox="0 0 432 355"`:

```
arms:
M0 0 L98 0 L195 103 L145 155 Z
M432 0 L334 0 L237 103 L287 155 Z
M0 355 L98 355 L195 252 L145 200 Z
M432 355 L334 355 L237 252 L287 200 Z
core:
M216 127 L264 177.5 L216 228 L168 177.5 Z
```

Wordmark, `viewBox="0 0 1156 191"`:

```
M0 0 L42 0 L42 157 L139 157 L139 191 L0 191 Z
M174 0 L313 0 L313 35 L216 35 L216 76 L307 76 L307 110 L216 110 L216 156 L316 156 L316 191 L174 191 Z
M338 0 L384 0 L434.5 153 L485 0 L531 0 L459.5 191 L409.5 191 Z
M560 0 L699 0 L699 35 L602 35 L602 76 L693 76 L693 110 L602 110 L602 156 L702 156 L702 191 L560 191 Z
M743 0 L785 0 L785 157 L882 157 L882 191 L743 191 Z
M973 0 L1021.5 0 L1063 64 L1104.5 0 L1153 0 L1089 94.5 L1155 191 L1106.5 191 L1063 125 L1019.5 191 L971 191 L1037 94.5 Z
```

Horizontal lockup, one SVG with `viewBox="0 0 1700 355"`: the symbol at (0, 0), then the wordmark translated to (544, 82). With `markOnly`, render the symbol alone. Keep `dir="ltr"`. Size it by height, for example `h-[1.3em] w-auto`.
