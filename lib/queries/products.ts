// NOTE: no file-level 'use cache' — each cached function opts in itself.
// getProductsAdmin() must stay uncached because it reads cookies() for the
// admin session, which is not allowed inside a cache scope.
import { cacheLife, cacheTag } from "next/cache";
import { createSupabasePublicClient, createSupabaseServerClient } from "@/lib/supabase/server";
import { getCategoryIdTree, collectCategoryDescendantIds } from "@/lib/queries/categories";
import { brandKey } from "@/lib/brand-logos";
import type { DbProduct, DbVariant } from "@/lib/supabase";
import { productWarranty, warrantyFromMonths, type Warranty } from "@/lib/warranty";

export type ProductWithVariants = {
  product: DbProduct;
  variants: DbVariant[];
  /** The product's own warranty period, if its specs state one (getProductBySlug only). */
  warranty?: Warranty | null;
};

export async function getProductBySlug(slug: string, locale: string): Promise<ProductWithVariants | null> {
  "use cache";
  cacheLife("hours");
  cacheTag("products", `product:${slug}`);

  const supabase = createSupabasePublicClient();

  const { data: product, error: pErr } = await supabase
    .from("products")
    .select("*")
    .eq("slug", slug)
    .eq("is_active", true)
    .maybeSingle();

  if (pErr) throw new Error(`getProductBySlug: ${pErr.message}`);
  if (!product) return null;

  const [{ data: variants, error: vErr }, { data: translation }] = await Promise.all([
    supabase
      .from("variants")
      .select("*")
      .eq("product_id", product.id)
      .order("price", { ascending: true }),
    supabase
      .from("product_translations")
      .select("title, description, specs")
      .eq("product_id", product.id)
      .eq("lang", locale)
      .maybeSingle(),
  ]);

  if (vErr) throw new Error(`getVariants: ${vErr.message}`);

  // Overlay the locale-specific translation onto the base row, falling back
  // to the untranslated products.* columns whenever a language has no
  // product_translations row (or a field within it is empty).
  //
  // Every field is checked the same way — null, "" and whitespace-only all
  // count as "not translated". Rows are written straight to Supabase by the
  // external product pipeline, which does not normalise blanks to NULL the
  // way the admin form does, so a field can legitimately arrive as "".
  let localized: DbProduct = product;
  if (translation) {
    const translatedSpecs = translation.specs as Record<string, string> | null;
    localized = {
      ...product,
      name: translation.title?.trim() ? translation.title : product.name,
      description: translation.description?.trim() ? translation.description : product.description,
      specs: translatedSpecs && Object.keys(translatedSpecs).length > 0 ? translatedSpecs : product.specs,
    };
  }

  // The product's own warranty_months first (set in the dashboard or the table), then
  // the specs text — the page language's first, then the base specs: a translation can
  // leave the warranty out (two of the three products that state one, 2026-12-14).
  // The store default is applied by the page, which has the store config.
  const warranty =
    warrantyFromMonths(product.warranty_months) ??
    productWarranty(translation?.specs as Record<string, unknown> | null) ??
    productWarranty(product.specs as Record<string, unknown> | null);

  return { product: localized, variants: variants ?? [], warranty };
}

/** A product as a listing card shows it, its name already in the visitor's language. */
export type ProductSummary = Pick<DbProduct, "id" | "name" | "slug" | "brand" | "images">;

/**
 * Swaps each product's name for its product_translations title in `locale`, when one
 * exists and isn't blank — the same fallback rule getProductBySlug() applies. One
 * query for the whole list. A failed lookup leaves the base names, rather than
 * taking the page down over a translation.
 */
async function withTranslatedNames<T extends { id: string; name: string }>(
  supabase: ReturnType<typeof createSupabasePublicClient>,
  products: T[],
  locale: string,
): Promise<T[]> {
  if (products.length === 0) return products;

  const { data } = await supabase
    .from("product_translations")
    .select("product_id, title")
    .eq("lang", locale)
    .in("product_id", products.map((p) => p.id));

  const titles = new Map<string, string>();
  for (const row of data ?? []) {
    if (row.title?.trim()) titles.set(row.product_id, row.title);
  }
  return products.map((p) => {
    const title = titles.get(p.id);
    return title ? { ...p, name: title } : p;
  });
}

/**
 * Every visible product in the given categories, for the category page, with names in
 * `locale`. `categoryIds` is the category plus its descendants, already resolved by
 * the caller (see collectCategoryDescendantIds). Unpaged: a category page lists its
 * whole range. Visibility is the same rule as every other listing: active, has a slug,
 * and has at least one variant (without one there is no price).
 */
export async function getProductsInCategories(
  categoryIds: string[],
  locale: string,
): Promise<ProductSummary[]> {
  "use cache";
  cacheLife("hours");
  // Both tags: a product edit and a category edit can each change this list.
  cacheTag("products", "categories");

  const supabase = createSupabasePublicClient();
  const { data, error } = await supabase
    .from("products")
    .select("id, name, slug, brand, images, variants!inner(id)")
    .in("category_id", categoryIds)
    .eq("is_active", true)
    .not("slug", "is", null)
    .order("name");

  if (error) throw new Error(`getProductsInCategories: ${error.message}`);

  const products: ProductSummary[] = (data ?? []).map(({ id, name, slug, brand, images }) => ({
    id, name, slug, brand, images,
  }));
  return withTranslatedNames(supabase, products, locale);
}

export async function generateStaticProductParams(): Promise<{ slug: string }[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("products");

  const supabase = createSupabasePublicClient();
  const { data, error } = await supabase
    .from("products")
    .select("slug")
    .eq("is_active", true)
    .not("slug", "is", null);

  if (error) throw new Error(`generateStaticProductParams: ${error.message}`);
  return (data ?? []).map((r) => ({ slug: r.slug as string }));
}

export async function getProductsByCategoryId(
  categoryId: string,
  excludeProductId: string,
  locale: string,
  limit = 6,
): Promise<ProductWithVariants[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("products");

  const supabase = createSupabasePublicClient();

  const { data: products, error } = await supabase
    .from("products")
    .select("*")
    .eq("category_id", categoryId)
    .eq("is_active", true)
    .not("slug", "is", null)
    .neq("id", excludeProductId)
    .limit(limit);

  if (error) throw new Error(`getProductsByCategoryId: ${error.message}`);
  if (!products?.length) return [];

  const productIds = products.map((p) => p.id);
  const { data: variants } = await supabase
    .from("variants")
    .select("*")
    .in("product_id", productIds)
    .order("price", { ascending: true });

  const variantsByProduct: Record<string, DbVariant[]> = {};
  for (const v of variants ?? []) {
    if (!variantsByProduct[v.product_id]) variantsByProduct[v.product_id] = [];
    variantsByProduct[v.product_id].push(v);
  }

  const named = await withTranslatedNames(supabase, products, locale);
  return named.map((p) => ({
    product: p,
    variants: variantsByProduct[p.id] ?? [],
  }));
}

export type ProductFilters = {
  /** Names come back in this language (product_translations), falling back to English. */
  locale: string;
  categorySlug?: string;
  /** Plural: the sidebar renders checkboxes, so several may be active at once. */
  brands?: string[];
  /** Only products with a variant in stock (stock_quantity > 0). */
  inStock?: boolean;
  /** Only products with a discounted variant. A DB check constraint
      (sale_price_below_regular) guarantees a set sale_price is below price, so
      "has a sale_price" is the whole test. */
  onSale?: boolean;
  priceMin?: number;
  priceMax?: number;
  /** 1-based. A page past the last one falls back to page 1 (see getProductsPage). */
  page?: number;
  pageSize?: number;
  /** Explicit product ids — the Storefront Builder's "Pick Products" picker. When set,
      this replaces pagination entirely (a curated pin list, not a filtered page), so
      `page`/`pageSize` are ignored. Order is NOT preserved — Postgres's `IN (...)`
      returns rows in whatever order it likes; callers that care use orderByIds() below. */
  ids?: string[];
};

export type ProductPage = {
  items: ProductWithVariants[];
  /** Every product matching the filters, across all pages. */
  total: number;
  /** The page actually returned — 1 when the requested page was past the end. */
  page: number;
  pageSize: number;
};

/**
 * Every way the products spell these brands. Brands are typed by hand, so "JBL", "jbl" and
 * "JBL " can all be in the table, and an exact match would miss some of them.
 */
async function brandSpellings(
  supabase: ReturnType<typeof createSupabasePublicClient>,
  brands: string[],
): Promise<string[]> {
  const { data, error } = await supabase
    .from("products")
    .select("brand")
    .eq("is_active", true)
    .not("brand", "is", null);
  if (error) throw new Error(`brandSpellings: ${error.message}`);

  const wanted = new Set(brands.map(brandKey));
  return [...new Set(data.map((r) => r.brand as string))].filter((b) => wanted.has(brandKey(b)));
}

async function queryProducts(params: ProductFilters): Promise<ProductPage> {
  const { locale, categorySlug, brands, inStock, onSale, priceMin, priceMax, ids } = params;
  const pageSize = params.pageSize ?? 24;
  const page = Math.max(1, Math.floor(params.page ?? 1));

  const supabase = createSupabasePublicClient();

  // If filtering by category slug, resolve it to its id plus every descendant id —
  // products are tagged at leaf categories, so filtering by a parent's exact id alone
  // would silently exclude everything in its subtree (see collectCategoryDescendantIds).
  let categoryIds: string[] | null = null;
  if (categorySlug) {
    const { data: cat } = await supabase
      .from("categories")
      .select("id")
      .eq("slug", categorySlug)
      .maybeSingle();
    if (!cat?.id) return { items: [], total: 0, page: 1, pageSize };
    categoryIds = collectCategoryDescendantIds(cat.id, await getCategoryIdTree());
  }

  // `variants!inner`: a product is listed only when at least one of its variants passes
  // the stock/sale/price filters below, and only those variants come back with it. The
  // filters run in the database BEFORE .range() cuts the page, so every page is full
  // and `count` is the real total. (They used to run on the variants of an already-cut
  // page, so a price filter only ever searched the newest 24 products.)
  let query = supabase
    .from("products")
    .select("*, variants!inner(*)", { count: "exact" })
    .eq("is_active", true)
    .not("slug", "is", null)
    // Newest first, with id as a tiebreaker: rows imported together share a
    // created_at, and without one they could swap places between two page loads —
    // showing a product twice and skipping another.
    .order("created_at", { ascending: false })
    .order("id", { ascending: true })
    .order("price", { referencedTable: "variants", ascending: true });

  if (categoryIds) query = query.in("category_id", categoryIds);
  if (brands?.length) {
    // Quoted by hand: .in() leaves " JBL" bare, and the API then drops the leading space.
    const spellings = (await brandSpellings(supabase, brands)).map((b) => JSON.stringify(b));
    query = query.filter("brand", "in", `(${spellings.join(",")})`);
  }
  // Both apply to the same variant row: "in stock" + "on sale" means one variant
  // that is both, not one of each.
  if (inStock) query = query.gt("variants.stock_quantity", 0);
  if (onSale) query = query.not("variants.sale_price", "is", null);
  if (priceMin != null) query = query.gte("variants.price", priceMin);
  if (priceMax != null) query = query.lte("variants.price", priceMax);

  // A pin list is a fixed set, not a page — applying .range() on top of .in() would
  // silently truncate a Builder pick longer than the default page size.
  if (ids?.length) {
    query = query.in("id", ids);
  } else {
    query = query.range((page - 1) * pageSize, page * pageSize - 1);
  }

  const { data, error, count } = await query;
  if (error) {
    // PGRST103 = the page starts past the last row (an old link after products were
    // removed, or a hand-edited ?page=). Show the first page rather than an error.
    if (error.code === "PGRST103" && page > 1) return queryProducts({ ...params, page: 1 });
    throw new Error(`getProductsFiltered: ${error.message}`);
  }

  const rows = (data ?? []).map(({ variants, ...product }) => ({ product, variants }));
  const named = await withTranslatedNames(
    supabase,
    rows.map((r) => r.product),
    locale,
  );
  return {
    items: named.map((product, i) => ({ product, variants: rows[i].variants })),
    total: count ?? rows.length,
    page,
    pageSize,
  };
}

/** One page of products plus the total, for the products listing and its page links. */
export async function getProductsPage(params: ProductFilters): Promise<ProductPage> {
  "use cache";
  cacheLife("hours");
  cacheTag("products");
  return queryProducts(params);
}

/** Just the products — for the home sections, which never page. */
export async function getProductsFiltered(params: ProductFilters): Promise<ProductWithVariants[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("products");
  return (await queryProducts(params)).items;
}

/**
 * Re-orders a product list to match an explicit id order — used after
 * `getProductsFiltered({ ids })` so a Builder-pinned section (Top deals, Bestsellers,
 * Top brands) shows products in the order the admin arranged them, not whatever order
 * Postgres's `IN (...)` happened to return. Ids that no longer resolve to a visible
 * product (deleted, deactivated, or lost its last variant) are dropped rather than
 * leaving a gap.
 */
export function orderByIds<T extends { product: { id: string } }>(items: T[], ids: string[]): T[] {
  const byId = new Map(items.map((item) => [item.product.id, item]));
  return ids.map((id) => byId.get(id)).filter((item): item is T => item !== undefined);
}

export async function getBrandsForCategory(categorySlug?: string): Promise<string[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("products");

  const supabase = createSupabasePublicClient();

  let query = supabase
    .from("products")
    .select("brand")
    .eq("is_active", true)
    .not("brand", "is", null);

  if (categorySlug) {
    const { data: cat } = await supabase
      .from("categories")
      .select("id")
      .eq("slug", categorySlug)
      .maybeSingle();
    if (cat?.id) {
      const categoryIds = collectCategoryDescendantIds(cat.id, await getCategoryIdTree());
      query = query.in("category_id", categoryIds);
    }
  }

  const { data } = await query;
  // One entry per brand, however many ways the products spell it. Capitals sort first, so
  // "JBL" is the spelling shown rather than "jbl".
  const byKey = new Map<string, string>();
  for (const name of (data ?? []).map((r) => (r.brand as string).trim()).sort()) {
    if (name && !byKey.has(brandKey(name))) byKey.set(brandKey(name), name);
  }
  return [...byKey.values()];
}

export async function getProductsAdmin(): Promise<ProductWithVariants[]> {
  // No cache — admin always gets fresh data. Uses server client for session-aware RLS.
  const supabase = await createSupabaseServerClient();

  const { data: products, error } = await supabase
    .from("products")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) throw new Error(`getProductsAdmin: ${error.message}`);
  if (!products?.length) return [];

  const productIds = products.map((p) => p.id);
  const { data: variants } = await supabase
    .from("variants")
    .select("*")
    .in("product_id", productIds)
    .order("price", { ascending: true });

  const variantsByProduct: Record<string, DbVariant[]> = {};
  for (const v of variants ?? []) {
    if (!variantsByProduct[v.product_id]) variantsByProduct[v.product_id] = [];
    variantsByProduct[v.product_id].push(v);
  }

  return products.map((p) => ({
    product: p,
    variants: variantsByProduct[p.id] ?? [],
  }));
}
