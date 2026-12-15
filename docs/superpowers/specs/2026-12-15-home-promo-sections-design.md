# Optional home-page sections: two cards, customer videos, big banner

Approved by the owner on 2026-12-15 (inline mockup + "اه نفذ").

## Why
The owner wants Back Market-style promo blocks on the home page, and wants to add or
remove them without a developer. Nothing new shows to visitors until the owner adds it.

## What
The Builder's "Add Section" offers three kinds. Each can be added more than once, moved,
hidden, edited and deleted.

| Kind | Desktop | Phone |
|---|---|---|
| `cards` | two cards side by side: image, heading, description, button | stacked |
| `videos` | a row of cards: video, customer name, words, stars, the product bought | swipe |
| `banner` | one wide block, text on the start side, image on the end side | image, then text under it |

- Texts are Arabic + English. A language left empty shows the other one.
- Backgrounds are the named surfaces only: light grey (default), Graphite, Neon.
- A videos card may hold a photo instead of a video.
- A video loads only when the visitor presses play. One plays at a time.
- An empty section renders nothing, and the Builder says so on its row.

## Constraints
- Supabase free plan: 1 GB storage, 5 GB cached egress a month, shared with product images.
  So: 15 MB per video, no preload, long cache time.
- Vercel functions take 4.5 MB bodies, so the browser uploads straight to Storage with a
  signed URL that an admin-only route issues.
- iPhone HEVC files don't play in many browsers: refuse them, with advice to send the
  video through WhatsApp first.
- Brand rules (app/globals.css, lib/surfaces.ts): no gradients, no free colours, one large
  neon block per page.

## Approaches considered
1. **Own storage bucket (chosen).** No third-party branding; costs storage and egress.
2. YouTube links: free hosting, but YouTube's look, suggestions and cookies in the store.
3. Photos only: cheapest, but the owner asked for videos.

## Left to the builder
Spacing, card widths, icon choice, copy of the Builder's hints.
