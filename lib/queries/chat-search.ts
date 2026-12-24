/**
 * Product search for the shopping assistant, over the store's own catalogue: names in both
 * languages, brand and category. Prices, stock and pictures always come from here, even
 * when Meilisearch (optional, see lib/meilisearch.ts) picks the products.
 */
import type { ProductWithVariants } from "@/lib/queries/products";
import { loadSearchEntries } from "@/lib/queries/search";
import { vectorSearchProducts } from "@/lib/meilisearch";
import { isRenderableImage } from "@/lib/images";
import { rankByWords } from "@/lib/search-text";

export type ChatProduct = {
  id: string;
  slug: string;
  name: string;
  brand: string;
  price: number;
  /** The price before the discount, only when there is one. */
  originalPrice?: number;
  imageUrl?: string;
};

export type ChatSearchResult = {
  count: number;
  products: ChatProduct[];
  /** Nothing matched within the budget: these cost more, cheapest first. */
  overBudget?: true;
  /** When nothing matched: what the store does sell, so the assistant can say so. */
  availableCategories?: string[];
};

type Entry = { product: ChatProduct; words: string[]; category?: string };

function toChatProduct({ product, variants }: ProductWithVariants): ChatProduct | null {
  const inStock = variants.filter((v) => v.stock_quantity > 0);
  if (!product.slug || inStock.length === 0) return null;
  const cheapest = inStock.reduce((a, b) => ((b.sale_price ?? b.price) < (a.sale_price ?? a.price) ? b : a));
  const image = Array.isArray(product.images)
    ? product.images.find((i): i is string => typeof i === "string" && isRenderableImage(i))
    : undefined;
  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    brand: product.brand ?? "",
    price: cheapest.sale_price ?? cheapest.price,
    ...(cheapest.sale_price != null ? { originalPrice: cheapest.price } : {}),
    ...(image ? { imageUrl: image } : {}),
  };
}

/** Everything a customer can buy now, with the words each product can be found by. */
async function loadCatalogue(locale: "en" | "ar"): Promise<Entry[]> {
  return (await loadSearchEntries({ locale })).flatMap(({ item, words, category }) => {
    const product = toChatProduct(item);
    return product ? [{ product, words, category }] : [];
  });
}

/** Best matches first, the cheaper of two equal ones before the other. */
function rank(entries: Entry[], intent: string): Entry[] {
  return rankByWords(entries, intent, (a, b) => a.product.price - b.product.price);
}

export async function searchForChat(
  intent: string,
  { locale, maxPrice, limit = 5 }: { locale: "en" | "ar"; maxPrice?: number; limit?: number },
): Promise<ChatSearchResult> {
  const catalogue = await loadCatalogue(locale);
  const affordable = maxPrice ? catalogue.filter((e) => e.product.price <= maxPrice) : catalogue;

  let found: Entry[] = [];
  if (process.env.MEILISEARCH_HOST) {
    const byId = new Map(affordable.map((e) => [e.product.id, e]));
    const { products } = await vectorSearchProducts(intent, { maxPrice, limit });
    found = products.flatMap((p) => byId.get(p.id) ?? []);
  }
  if (found.length === 0) found = rank(affordable, intent);

  const products = found.slice(0, limit).map((e) => e.product);
  if (products.length > 0) return { count: products.length, products };
  if (maxPrice) {
    const dearer = rank(catalogue, intent)
      .map((e) => e.product)
      .sort((a, b) => a.price - b.price)
      .slice(0, limit);
    if (dearer.length > 0) return { count: dearer.length, products: dearer, overBudget: true };
  }
  return {
    count: 0,
    products: [],
    availableCategories: [...new Set(catalogue.flatMap((e) => e.category ?? []))],
  };
}
