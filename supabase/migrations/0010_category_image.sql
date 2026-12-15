-- 0010_category_image.sql
--
-- An optional photo per category, uploaded at /dashboard/categories and shown beside
-- the category's name in the header's category menu (components/layout/category-bar.tsx).
-- A category without one shows its icon instead, so the column stays nullable and no
-- existing row needs a value.
--
-- The get_category_tree() RPC is unchanged: lib/queries/categories.ts › getCategoryTree()
-- reads this column in a separate query and attaches it to the tree.

alter table public.categories add column if not exists image_url text;

comment on column public.categories.image_url is
  'Optional photo shown beside the category name in the header menu. Null = show the icon.';
