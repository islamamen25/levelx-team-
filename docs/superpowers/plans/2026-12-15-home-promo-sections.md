# Home promo sections: implementation plan

**Goal:** three optional, repeatable home sections, controlled from the Storefront Builder.

**Architecture:** a section added in the Builder carries `type` plus a unique `id`; the home
page picks its component by `type ?? id`. Content sits in `store_configuration.layout`
(JSON), so no table changes. Videos go to a new public bucket through a signed upload URL.

**Tech stack:** Next.js 16.2, Tailwind v4, Supabase Storage, Zod 4.

**Spec:** [the design](../specs/2026-12-15-home-promo-sections-design.md)

No test runner exists, so pure functions are checked with a throwaway script, the rest with
`tsc`, `lint`, `build` and the browser, against the `levelx-test` database.

## Tasks
1. **Data and storage**
   - `lib/promo.ts` (client-safe): `PromoKind`, `PromoContent`, `CustomerStory`, text limits,
     `pickText(ar, en, locale)`, `isEmptyPromoSection(section)`.
   - `lib/videos.ts` (client-safe): bucket name, 15 MB limit, `isStoreVideo(url)`,
     `mp4VideoCodecs(bytes)`.
   - `lib/store-config.ts` and the Zod schema in `app/api/admin/store-config/route.ts`: the
     new fields (Zod drops unknown keys, so a field missing there is silently lost).
   - `supabase/migrations/0012_customer_videos_bucket.sql`: bucket + admin-only INSERT.
   - `app/api/admin/upload-video/route.ts`: `POST {type, size}` ⇒ `{path, token, url}`.
   - `next.config.ts`: `media-src` in the report-only CSP.
2. **Storefront:** `components/home/promo.tsx` (`PromoCards`, `PromoBanner`),
   `customer-stories.tsx` + `customer-stories-carousel.tsx`, registry in the home page.
3. **Builder:** `components/admin/promo-section-editor.tsx`, the Add dialog and row rules in
   `section-manager.tsx`, single-pick mode in `product-selector-modal.tsx`, `ids` in
   `api/admin/products/search`.
4. **Verify:** add, fill, save, reorder, hide and delete each kind on the test database; ar/en;
   phone and desktop; play a video; refuse HEVC and >15 MB.

## Review focus
- Only one language filled in ⇒ the other language's page shows that text, not a blank.
- A product picked for a customer, later deactivated ⇒ the card stays, without the product row.
- One of two cards left empty ⇒ the filled one takes the full width, no hole.
- A section added and saved with no content ⇒ nothing on the home page, no empty gap.
- Arrows in Arabic (RTL `scrollLeft` is negative) ⇒ they move the row and disable at its ends.
