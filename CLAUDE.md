@AGENTS.md
# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 0. Pre-flight (read first)
Next.js 16.5 has breaking changes from training data. **Before writing any Next/React code**, consult `node_modules/next/dist/docs/` for the relevant API. Heed deprecation notices.

**Product data → Supabase:** any task that creates, imports, or updates rows in
`products` / `variants` / `product_translations` — **read [`COWORK.md`](COWORK.md) first**.
It holds the write contract (columns, enums, the `UNIQUE (product_id, lang)` upsert),
the rules that decide whether a product is visible on the storefront at all, and the
mandatory `POST /api/revalidate` step. Direct DB writes do **not** invalidate the
Next.js cache — skip that call and your data will not appear for up to an hour.

---

## 1. Project Identity
Premium electronics & home appliances e-commerce — Egyptian market.
- **Visual DNA:** Hyper-minimalist (Apple) + Storytelling scroll (Dyson) + Trust signals (Back Market)
- **Key UX Patterns:** Bento Grid listings · Split-screen PDP · One-page checkout
- **Location:** `D:\level X\tekdom`
- **Status:** Late-stage development — most features done, minor work remaining

---

## 2. Tech Stack (Exact Versions)
| Layer | Technology |
|---|---|
| Framework | Next.js **16.5** (App Router) + React **19.2** |
| Styling | Tailwind CSS **v4** + shadcn/ui (style `base-nova`, icons `lucide`) + GSAP + Lenis |
| AI Layer | Vercel AI SDK **6.0** + OpenAI + Meilisearch (semantic vector search) |
| Database | Supabase (PostgreSQL + RLS) — ref: `xeylyyfmcucphggqwxdv` |
| Client State | Zustand |
| i18n | next-intl |
| Checkout | **Cash on Delivery** — `create_cod_order()` RPC, see §12 |
| Payments | Paymob — ⚠️ **PLANNED, NOT BUILT.** Zero lines of code exist. |
| Logistics | Bosta — ⚠️ **PLANNED, NOT BUILT.** Zero lines of code exist. |
| Auth/OTP | WhatsApp Business API — ⚠️ **PLANNED, NOT BUILT.** |
| Infra | **Vercel** (project `levelx-team`, auto-deploys from `master`). Sole deploy target — the Cloudflare tooling was removed 2026-08-02, see §3. |

---

## 3. Commands
- `npm run dev` — local dev server
- `npm run build` — production Next build
- `npm run lint` — ESLint (config: `eslint.config.mjs`)
> **Cloudflare is gone (2026-08-02).** `open-next.config.ts`, the
> `.github/workflows/deploy.yml` "Deploy to Cloudflare Pages" workflow, the
> `build:cloudflare`/`preview`/`deploy` scripts, the `@opennextjs/cloudflare` +
> `wrangler` dev-dependencies and `wrangler.toml` (that last one missed until
> 2026-08-03) were all removed, and the owner deleted the Cloudflare
> project. It had never served traffic — production always came from Vercel — but the
> workflow and the Cloudflare↔GitHub integration failed on **every** commit, which
> trains you to ignore a red ✗. Deploying is now just: merge to `master`.
> `lib/get-client-ip.ts` reads `cf-connecting-ip` only when the connection comes from
> Cloudflare's own addresses. Never trust it unconditionally: that let anyone skip the limits.
> Firewall, domain and HSTS steps: `SECURITY_NETWORK_SETUP.md`.
- `npx tsx scripts/seed-meilisearch.ts` — reseed Meilisearch index

No test runner is configured.

---

## 4. Architecture
- **Routing**: All user-facing routes live under `app/[locale]/`. The locale prefix is injected by `proxy.ts` (a `next-intl` `createMiddleware` wrapper) using `i18n/routing.ts`. It also refuses `/api/*` requests with no user agent or an attack tool's; `/api/revalidate` and `/api/webhooks/*` are exempt, so put new webhooks there. Translations live in `messages/`. API routes under `app/api/{admin,chat,search}` are **not** locale-scoped.
- **Data layer**: reads go through `lib/queries/*`; clients in `lib/supabase/server.ts`; RLS enforced server-side. Schema migrations in `supabase/migrations/` — ⚠️ these have **drifted** and can no longer rebuild the live schema; trust the live DB. See the map in §4b.
- **Search / AI**: Meilisearch (`lib/meilisearch.ts`) + OpenAI embeddings (`lib/embeddings.ts`). AI SDK tools registered under `lib/tools/` (e.g. `search-products.ts`). Spend guarded by `lib/ai-budget.ts` and `lib/rate-limit.ts`.
- **Request limits**: `lib/rate-limit.ts`. A new public endpoint or Server Action calls `checkRateLimit()` with `authLimiter`, `checkoutLimiter`, `aiAndApiLimiter` or `contactLimiter`. Counted in Upstash Redis (`UPSTASH_REDIS_REST_URL` / `_TOKEN`); without it production counts per server instance and local dev has no limits. Admin routes use the in-memory `rateLimit()`. Calls the browser makes straight to Supabase Auth do not pass through here: their limits are in the Supabase dashboard.
- **Client state**: Zustand cart store in `lib/cart-store.ts`.
- **Path aliases** (`tsconfig.json` + `components.json`): `@/components`, `@/components/ui`, `@/lib`, `@/lib/utils`, `@/hooks`.

---

## 4b. Maps — read these instead of re-deriving them

> Regenerate the route list with `find app -name "page.tsx" -o -name "route.ts"`.
> The DB map changes only when a migration does.

### Routes — storefront

| Path | File |
|---|---|
| `/[locale]` | `app/[locale]/page.tsx` — sections come from a **`SECTION_REGISTRY`** and are ordered/toggled by `store_configuration.layout` in the DB. Built-in sections are keyed by `id`; optional ones the owner adds (two cards, customer videos, big banner) by `type` — see `lib/promo.ts` |
| `/[locale]/products` · `/products/[slug]` | PLP · PDP |
| `/[locale]/category/[slug]` | category listing |
| `/[locale]/checkout` | COD checkout |
| `/[locale]/orders` · `/orders/[number]` | "My orders": the signed-in customer's own orders, read-only (§12). Signed out goes to `/login?next=…` and back |
| `/[locale]/returns` · `/privacy` | Refund Policy · Privacy Policy. Their text is in `messages/*.json` under `policies`, which is read on the server only: `app/[locale]/layout.tsx` leaves it out of the messages sent to the browser. Change the `updated` line with every edit. Contact details are in `lib/contact.ts` |
| `/[locale]/login` · `/reset-password` | auth |

### Routes — admin (all under `(admin)`, guarded by `(admin)/layout.tsx`)

| Path | Purpose |
|---|---|
| `/dashboard` | KPI cards + charts — **⚠️ still fed by `lib/mock-dashboard.ts`, not real orders** |
| `/dashboard/orders` | order list, status changes, COD fulfilment |
| `/dashboard/catalog` · `/catalog/new` · `/catalog/edit?id=` | products. Edit uses `?id=` not `/[id]` — a dynamic segment needs a prerender shell the cookie-based guard cannot produce under `cacheComponents` |
| `/dashboard/categories` | categories + home-tile presentation |
| `/dashboard/subscribers` | emails from the home page sign-up form: copy all, delete one (that is how someone unsubscribes) |
| `/dashboard/builder` | theme + home sections: order, show/hide, content, and adding the optional ones |

### API

`/api/orders` (public POST → `place_cod_order` RPC) · `/api/newsletter` (public POST → `subscribe_newsletter` RPC, migration `0018`; answers the same for an email already saved) · `/api/admin/{orders,products,products/search,categories,store-config,subscribers,upload,upload-video}` (all `requireAdmin()`) · `/api/revalidate` (secret header) · `/api/chat` · `/api/search/semantic`

### Modules

| Import from | For |
|---|---|
| `lib/queries/{products,categories,orders}.ts` | **all** DB reads. Never query Supabase from a component. |
| `lib/queries/search.ts` · `lib/search-text.ts` | the header search bar (`/products?q=`): matches names in both languages, brand and category. `lib/search-text.ts` holds the word rules and the Arabic → English word list, shared with the chat; add a brand's Arabic spelling there |
| `lib/queries/chat-search.ts` | the chat assistant's product search: the catalogue itself (in stock only), with Meilisearch choosing the products when `MEILISEARCH_HOST` is set. Without `OPENAI_API_KEY`, or when the budget breaker is open, `/api/chat` streams a `data-fallback` part with matching products instead of an answer |
| `lib/supabase/server.ts` | `createSupabaseServerClient()` (session/cookies) · `createSupabasePublicClient()` (anon, cacheable) |
| `lib/supabase/require-admin.ts` | auth gate for every `api/admin/*` route |
| `lib/supabase/require-customer.ts` | sign-in gate for a customer's own pages: returns the user id, or redirects to `/login?next=…` |
| `lib/supabase/types.ts` | generated `Database` type (752 lines — grep it, don't read it) |
| `lib/supabase.ts` | browser singleton + `DbProduct`/`DbVariant`/`DbCategory` aliases. *Yes, this coexists with `lib/supabase/` — historical, not a mistake to fix casually.* |
| `lib/promo.ts` · `lib/videos.ts` · `lib/admin-upload.ts` | optional home sections (shapes, limits, `pickText`) · customer-video rules (15 MB, MP4/WebM, no HEVC) · browser-side admin uploads. **A new `PageSection` field must also go in the Zod schema of `api/admin/store-config`, or saving drops it.** |
| `lib/brand-logos.ts` | brand-logo row sizes, per-logo zoom limits, the deals row's styles, and matching a typed brand name to the products' spelling |
| `lib/format.ts` | `formatEGP`, `formatDateTime`. **Never re-declare these** — they were duplicated in 8 files and drifted. Dates are always Cairo time. |
| `lib/cart-store.ts` · `lib/store-config.ts` · `lib/category-presentation.ts` | cart (Zustand) · store config · category icon/colour registry |

Components are grouped by surface: `home/` `plp/` `pdp/` `checkout/` `chat/` `admin/` `layout/` `ui/`(shadcn).

### Database — 16 tables, RLS on all

```
categories ──parent_id──▶ categories        (self-referencing tree)
products ──category_id──▶ categories
variants ──product_id──▶ products           ← no variant = product INVISIBLE in listings
product_translations ──product_id──▶ products   UNIQUE(product_id, lang), lang ∈ {ar,en}
product_images ──product_id──▶ products
product_category ──category_id──▶ categories    ⚠️ product_id has NO FK constraint
orders ◀──order_id── order_items ──product_id──▶ products
  │                              └─variant_id──▶ variants
  └─user_id──▶ auth.users   (null = guest, or placed before 0017)
serial_items ──variant_id──▶ variants
profiles(id, role)  store_configuration  price_data  pending_approvals
advisory_signals    agent_states         newsletter_subscribers(email, locale)
```

**Product visibility requires all four:** `is_active = true` · `slug IS NOT NULL` ·
**≥1 `variants` row** · valid `category_id`. Missing variants is the usual culprit.

---

## 5. Strict Rules — Next.js 16.2
- **Caching is OPT-IN** — framework is dynamic by default.
  - Use `'use cache'` directive at top of file/component to enable static shell.
  - Use `cacheLife()` and `cacheTag()` for background revalidation.
- **NO `middleware.ts`** — use `proxy.ts` for edge routing and auth checks only. Never run heavy DB queries inside `proxy.ts`.
- **API Routes** — standard Web `Request`/`Response` only. Path: `app/api/.../route.ts`.

---

## 6. Strict Rules — Tailwind CSS v4
- **NO `tailwind.config.js`** — all config via `@theme` directives in `app/globals.css`.
- Colors in **P3 oklch** color space only.
- Dynamic utilities directly — `mt-15`, not `mt-[60px]`.
- Native container queries — `@container`, `@sm:` — no external plugins.

---

## 7. Strict Rules — Vercel AI SDK 6.0
- Multi-step tasks → `ToolLoopAgent` abstraction.
- Structured JSON → always `generateObject` / `streamObject` + Zod schema.
- Any tool that mutates/deletes DB → `needsApproval: true` (Human-in-the-Loop).

---

## 8. Critical Integration Rules

> ⚠️ Both integrations below are **not implemented**. These are the rules to follow
> *when* they are built — they do not describe existing code. Checkout is currently
> Cash on Delivery (§12).

### Paymob (Payments) — not built yet
- **NEVER** trust frontend SDK callbacks to fulfill orders.
- MUST validate HMAC signature in backend webhook before changing order status.
- Webhook route (planned): `app/api/webhooks/paymob/route.ts`.
- The `orders.payment_method` enum already reserves `'paymob'`, so adding it needs no
  enum migration — set it instead of `'cod'` and gate `status` on the verified webhook.

### Bosta (Logistics) — not built yet
- Trigger "Create Shipment" ONLY after the HMAC-verified payment webhook succeeds
  (for COD orders, after the confirmation call instead).
- Always async — never block the payment response.

---

## 8b. Strict Rules — Security
These apply to all new code. §9 is history; this section is the standing rule.

**Secrets**
- Only values that are safe in public get a `NEXT_PUBLIC_` name. Every other key is read in
  server code only and never returned in a response, logged or committed.
- Never use the `service_role` / `sb_secret_` key in the app. It skips RLS; the app needs only
  the public key plus the signed-in session.
- A new env var goes in `.env.example` by name, without its value.

**Database**
- A new table gets RLS and its policies in the same migration. No write policy with `true`, and
  none that only checks "is signed in": a write needs `is_admin()` or `user_id = (select auth.uid())`,
  and an UPDATE policy needs both `USING` and `WITH CHECK`.
- Customer data (`orders`, `order_items`, `profiles`) is never readable by `anon`.
- Permissions come from `profiles.role` only, never from `user_metadata`, which the user can edit.
- A `SECURITY DEFINER` function sets `search_path`, checks its caller, and has `EXECUTE` revoked
  from `public`, `anon` and `authenticated`, then granted only to the roles that need it. A new
  view uses `security_invoker = true`.
- An order's owner is `orders.user_id`, set by `create_cod_order()` from `auth.uid()`. It is never a
  parameter, never sent by the browser and never matched by email or phone: checkout lets anyone type
  anyone's. Customers only have SELECT on their own orders and items. A query for "my" rows also
  filters by `user_id`, because the admin policy shows an admin everyone's.

**API routes and Server Actions**
- Every `api/admin/*` route calls `requireAdmin()` before anything else. A Server Action checks the
  session itself: a guarded layout does not protect it.
- Validate all input with Zod. Prices, totals, roles and user ids never come from the browser.
- A new public endpoint calls `checkRateLimit()` (§4).
- A redirect target or link that came from outside goes through `lib/safe-redirect.ts`.
- Never put user or AI text in `dangerouslySetInnerHTML`. Unexpected errors show a general message;
  the details go to the server log.

**Check before merging** anything that touches auth, orders, RLS or env vars:
1. On `levelx-test`, never the live DB: account B can't read, change or delete account A's row,
   and an admin can still see it, which proves the test itself works.
2. The built browser files hold no `sk-`, `sb_secret_`, `service_role` or private env value.
3. The Supabase security advisors show nothing new.

---

## 9. Security Audit — Phase 2 (June 2026) — ✅ RESOLVED (verified 2026-07-21)

> فحص شامل أُجري على قاعدة البيانات الحقيقية (`xeylyyfmcucphggqwxdv`) والكود.
>
> **✅ تحديث 2026-07-21:** جميع البنود 🔴 و⚠️ أدناه **عُولجت وتم التحقق منها حيّاً** على قاعدة
> البيانات الفعلية. القسم مُبقى كسجل تاريخي. الحالة الحالية:
> - **🔴 #1 حارس الإدارة** → `app/[locale]/(admin)/layout.tsx` موجود (session + `is_admin()` → redirect).
> - **🔴 #2 RLS** → مفعّل على كل الجداول الـ13؛ لا جدول مكشوف.
> - **🔴 #3 Admin API** → كل route داخل `api/admin/` يستخدم `requireAdmin()` (`lib/supabase/require-admin.ts`).
> - **⚠️ ثغرات الـ policies** → كل الكتابة عبر `*_admin_all` بـ `is_admin()`؛ لا policy بـ `true` للكتابة.
> - **تحذيرات advisor المتبقية (WARN فقط):** `update_updated_at` search_path (أُصلح 2026-07-21)،
>   `is_admin`/`notify_n8n_category_change` EXECUTE سُحبت من `anon` (والأخيرة من `authenticated` أيضاً).
>   يبقى فقط `pg_net` extension في schema `public` — تجميلي، نقله قد يكسر webhook n8n، متروك عمداً.
>
> ⚠️ **لا تُعِد تنفيذ البنود أدناه** — هي تاريخ. تحقّق حيّاً عبر Supabase advisors قبل أي عمل أمني جديد.

### 🔴 مشاكل عاجلة (عُولجت — سجل تاريخي)

**1. لوحة الإدارة بدون auth guard**
- `proxy.ts` يعمل i18n فقط — لا يتحقق من الجلسة ولا من الـ role
- لا يوجد `app/[locale]/(admin)/layout.tsx` يحمي المسار
- **الحل:** أضف `layout.tsx` داخل `(admin)/` يتحقق من Supabase session + `is_admin()`

**2. RLS معطّل على 7 جداول**
الجداول التالية مكشوفة بالكامل للـ anon key — أي شخص يقدر يقرأ ويكتب:
- `products` ← الأخطر: كتالوج المنتجات كله مكشوف
- `pending_approvals` ← بيانات الموافقات حساسة
- `product_images`, `product_translations`, `price_data`, `advisory_signals`, `agent_states`

**الحل:** تفعيل RLS + إضافة policies مناسبة لكل جدول

**3. Admin API Routes بدون auth**
الملفات التالية تستخدم `ANON_KEY` مباشرة بدون التحقق من هوية المستخدم:
- `app/api/admin/products/route.ts` ← CRUD على المنتجات مفتوح
- `app/api/admin/store-config/route.ts` ← تعديل إعدادات المتجر مفتوح
- `app/api/admin/products/search/route.ts` ← بدون auth
- `lib/queries/products.ts` → `getProductsAdmin()` تستخدم `createSupabasePublicClient()` (لا session)

**الحل:** كل route داخل `api/admin/` يجب يستخدم `createSupabaseServerClient()` ويتحقق من `is_admin()` قبل أي عملية

### ⚠️ RLS Policies بها ثغرات

| الجدول | المشكلة |
|--------|---------|
| `variants` UPDATE | شرط `auth.role() = 'authenticated'` فقط — أي مستخدم مسجّل يغير الأسعار |
| `variants` INSERT | `WITH CHECK` فارغ — أي حد يضيف variants |
| `store_configuration` UPDATE | شرط `true` بدون فلتر — أي authenticated user يعدّل إعدادات المتجر |
| `categories` | توجد policy إضافية `"Public can read categories"` بـ `USING: true` تكشف الأقسام المخفية (`is_visible=false`) |
| `serial_items` | تستخدم `auth.role() = 'authenticated'` بدلاً من `is_admin()` |

### ⚠️ متغيرات بيئة غير موثّقة في `.env.example`
- `REVALIDATE_SECRET` — مستخدم في `app/api/revalidate/route.ts` ولكن غير مذكور
- مفاتيح Paymob (HMAC) — غير موثّقة
- مفاتيح Bosta — غير موثّقة
- WhatsApp Business API key — غير موثّقة

### ✅ ما هو آمن
- `categories` RLS مفعّل + `is_admin()` تعمل كـ SECURITY DEFINER ✅
- `profiles` RLS مفعّل ✅
- `product_category` RLS مفعّل ✅
- `app/api/revalidate/` محمي بـ `REVALIDATE_SECRET` header ✅
- `app/api/chat/` محمي بـ rate limit + Zod validation + budget check ✅
- `app/api/admin/categories/route.ts` يستخدم `createSupabaseServerClient()` (صح) ✅

---

## 10. Workflow
- **Always verify** — run `npm run build` or `npm run lint` after changes; don't just write code.
- **Server logs** — monitor the Next.js terminal directly; browser errors forward there in v16.2.
- **UI checks** — use `@vercel/next-browser` or Playwright MCP to inspect component trees, PPR shells, hydration diffs.
- Reference docs are not yet checked in — derive context from `lib/`, `supabase/migrations/`, and `app/[locale]/`.

---

## 11. Product Data Ingestion
Product rows are generated via **cowork** and written **straight to Supabase**.
The write contract, storefront visibility rules, and the mandatory
`POST /api/revalidate` step live in [`COWORK.md`](COWORK.md) — read it before
touching `products` / `variants` / `product_translations`.

The older n8n pipeline is retired; see the fallback note at the end of `COWORK.md`.

> 🔴 **Catalog reality check (2026-07-28):** 61 products exist but only **1 is active
> and sellable**. Of the 60 inactive ones, **59 have no `variants` row** (⇒ no price)
> and 54 have no images. A product without a variant is invisible in every listing —
> `COWORK.md §3`. Fixing this is the main blocker to going live, ahead of any feature work.

---

## 12. Checkout — Cash on Delivery

Orders are real as of migration `0003_orders_cod.sql`. Before that, the checkout form
collected card details and persisted **nothing** — it cleared the cart and showed a
success screen.

- **Tables:** `orders`, `order_items`. RLS: **no SELECT policy for `anon`** (customer PII
  must never be enumerable); admins get ALL via `is_admin()`; a signed-in customer gets SELECT on
  their own (`orders_select_own`, `order_items_select_own`, migration `0017`).
- **My orders** (`/[locale]/orders`, migration `0017`): shows orders placed while signed in. Guest
  orders and those from before `0017` have no owner, so they only appear in the dashboard. Someone
  else's order number gives the same "not found" page as one that does not exist. `0017` is
  on the live DB since 2026-12-23; the page needs its column.
- **The only write path is `place_cod_order()` → `create_cod_order()`** — `SECURITY DEFINER` RPCs. Do not
  insert into `orders` directly from application code. It exists for two reasons:
  1. **Atomicity** — order + items in one transaction; a failure mid-way rolls back
     entirely rather than leaving an order with no items.
  2. **Price integrity** — the client sends `variant_id` + `qty` only. Prices, VAT and
     total are read from `variants` and computed server-side, so a tampered payload
     cannot set its own price.
- **Stock** (migration `0013`, live since 2026-12-15): the RPC locks the variant rows, re-checks the stock and
  lowers `stock_quantity` in the same transaction. A shortage raises `Insufficient stock…`
  with `{variant_id, available}` in DETAIL, which `api/orders` returns as a 409 so checkout
  can name the item. Cancelling an order puts its stock back and un-cancelling takes it again
  (trigger `orders_cancel_stock`, migration `0015`; `orders.stock_taken` is null on orders
  placed before `0013`, which never took any).
- **New-order emails** (migration `0014` + `supabase/functions/new-order-alert`): one to the
  store, one to the customer when they left an address. Live since 2026-12-16; setup and where to look when an email
  does not arrive are in that folder's README. Changing the function's code here does nothing
  until it is deployed again.
- **Phone numbers** go through `lib/phone.ts` in the browser and in the API: Egyptian
  mobiles only (010/011/012/015), stored as `01XXXXXXXXX`.
- **City / area** is a list that follows the governorate (`lib/egypt-areas.ts`), plus "another
  area" typed by hand, so `orders.city` can hold any text. It stores the Arabic name in both
  languages. The delivery fee depends on the governorate only.
- **Signed-in customers** get the form filled in (`lib/checkout-details.ts`): name and email
  from sign-up, phone and address from their last order, kept in Supabase Auth
  `user_metadata.delivery`. The customer can edit that data, so never base a permission on it.
- **Pages keep their state** when left (`cacheComponents` hides them instead of unmounting).
  Anything that must not be there on return, like checkout's "Order received!" screen, has to
  be cleared in a `useLayoutEffect` cleanup.
- **VAT is 14%** (Egypt). It is defined twice on purpose — `VAT_RATE` in
  `components/checkout/checkout-form.tsx` for display, and `v_vat_rate` inside the RPC
  as the authoritative figure. **Change both together.**
- **Order numbers** are `LX-YYMMDD-NNNN` from `order_number_seq` — human-quotable,
  because customers read them back over the phone.
- **Admin screen:** `/[locale]/dashboard/orders` — list, search, filter, expand for items
  and delivery address, and change status via `PATCH /api/admin/orders?id=`. **Status is
  the only mutable field**; customer details and money are immutable because an order is a
  historical record, and letting the dashboard rewrite totals would defeat the server-side
  pricing in the RPC.
- Revenue on that screen counts **delivered orders only** — COD money is not real until
  the courier collects it.

### Fake orders (migrations `0015` + `0016`)
An order takes stock at once, so fake ones could empty the shop. `place_cod_order()` only
answers to `ORDER_SERVER_SECRET` (server env var; its twin is in Supabase Vault as
`order_server_secret`), and enforces: 10 per item, 20 units per order, 3 orders per phone per
day, 5 per hour and 10 per day per client. Change the limits there; `MAX_QTY` in
`lib/cart-store.ts` mirrors the first one.

**Going live, in this order:** run `0015` → put the secret in Vercel → deploy → place a test
order → run `0016`, which stops the public key from calling `create_cod_order()`. Running
`0016` early stops all orders on the old version. All done on the live DB 2026-12-22: gap closed.
Check: `select has_function_privilege('anon', 'public.create_cod_order(text,text,text,text,text,text,text,jsonb,text)', 'execute')`.

The advisor WARN about `place_cod_order` being callable by `anon` is expected.

---

## 13. Documentation
Always use Context7 MCP automatically when working with any library or API in this project (Next.js, React, Supabase, Tailwind, Vercel AI SDK) — don't wait for me to type "use context7" each time.
