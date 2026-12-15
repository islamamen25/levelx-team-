-- 0011 — Warranty periods the owner sets (2026-12-14).
--
-- products.warranty_months: this product's warranty, in months (12 = 1 year, 24 = 2
-- years). 0 ⇒ the product has NO warranty: the page hides its warranty row and
-- ignores the store default. NULL ⇒ the product page falls back to a "Warranty" / «الضمان» line in the
-- product's specs, then to the store default below, then to the generic
-- "Warranty on every device" line. Set it in the dashboard (Catalog → product →
-- Basic info → Warranty), in the Supabase table editor, or in an import sheet.
--
-- store_configuration.warranty_months: the store-wide default for products without
-- their own (Builder → Delivery & warranty). NULL ⇒ no default.
--
-- Additive only: two nullable columns, no data changed. RLS is unchanged — both
-- tables' existing policies already cover every column (products and
-- store_configuration are public-read, admin-write).

alter table public.products
  add column if not exists warranty_months smallint
  constraint products_warranty_months_range check (warranty_months between 0 and 120);

comment on column public.products.warranty_months is
  'Warranty in months (12 = 1 year). 0 = no warranty. NULL = use the specs text, then the store default.';

alter table public.store_configuration
  add column if not exists warranty_months smallint
  constraint store_configuration_warranty_months_range check (warranty_months between 1 and 120);

comment on column public.store_configuration.warranty_months is
  'Default warranty in months for products without their own. NULL = no default.';
