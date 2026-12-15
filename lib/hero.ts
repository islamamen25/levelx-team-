/**
 * Longest text a hero slide accepts, per field. One place for both sides of a save: the
 * Builder's inputs (components/admin/section-content-editor.tsx) and the API's Zod schema
 * (app/api/admin/store-config/route.ts). Client-safe, unlike lib/store-config.ts.
 */
export const HERO_TEXT_LIMITS = {
  eyebrow:     40,
  heading:     60,
  description: 140,
  cta_label:   24,
} as const;
