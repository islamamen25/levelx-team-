/**
 * Product search over the store's own catalogue: names in both languages, brand and
 * category, so an Arabic word finds a product on the English pages and the other way round.
 */
import {
  getProductsFiltered,
  type ProductFilters,
  type ProductPage,
  type ProductWithVariants,
} from "@/lib/queries/products";
import { getCategoryFlat } from "@/lib/queries/categories";
import { rankByWords, toWords } from "@/lib/search-text";

/** Longer than any catalogue this keyword search suits; past it, set up Meilisearch. */
const MAX_PRODUCTS = 1000;

export type SearchEntry = {
  item: ProductWithVariants;
  words: string[];
  /** The part of `words` that comes from the product's own names. */
  nameWords: string[];
  category?: string;
};

/** The listed products that pass `filters`, newest first, with the words each can be found by. */
export async function loadSearchEntries(
  { locale, ...filters }: Omit<ProductFilters, "page" | "pageSize" | "ids">,
): Promise<SearchEntry[]> {
  const other = locale === "ar" ? "en" : "ar";
  const [items, otherItems, categories, otherCategories] = await Promise.all([
    getProductsFiltered({ locale, ...filters, pageSize: MAX_PRODUCTS }),
    getProductsFiltered({ locale: other, pageSize: MAX_PRODUCTS }),
    getCategoryFlat(locale),
    getCategoryFlat(other),
  ]);
  const otherName = new Map(otherItems.map((i) => [i.product.id, i.product.name]));
  const category = new Map(categories.map((c) => [c.id, c]));
  const otherCategory = new Map(otherCategories.map((c) => [c.id, c.name]));

  return items.map((item) => {
    const { id, name, brand, category_id } = item.product;
    const cat = category_id ? category.get(category_id) : undefined;
    const words = (...text: (string | null | undefined)[]) => toWords(text.filter(Boolean).join(" "));
    const nameWords = words(name, otherName.get(id));
    const otherWords = words(brand, cat?.name, cat?.slug, cat && otherCategory.get(cat.id));
    return { item, words: [...new Set([...nameWords, ...otherWords])], nameWords, category: cat?.name };
  });
}

/** One page of the products matching `search`, best match first, for the search bar. */
export async function searchProductsPage(
  search: string,
  { page = 1, pageSize = 24, ...filters }: Omit<ProductFilters, "ids">,
): Promise<ProductPage> {
  // Of two equal matches, the one named so comes first: "charger" also finds the cables,
  // because their category is Chargers.
  const wanted = toWords(search);
  const inName = (e: SearchEntry) => wanted.filter((w) => e.nameWords.some((n) => n.startsWith(w))).length;
  const found = rankByWords(await loadSearchEntries(filters), search, (a, b) => inName(b) - inName(a));
  // A page past the last one shows the first, as in getProductsPage().
  const start = (page - 1) * pageSize;
  const shownPage = page >= 1 && start < found.length ? page : 1;
  const from = (shownPage - 1) * pageSize;
  return {
    items: found.slice(from, from + pageSize).map((e) => e.item),
    total: found.length,
    page: shownPage,
    pageSize,
  };
}
