/**
 * Product search for the shopping assistant, over the store's own catalogue: names in both
 * languages, brand and category. Prices, stock and pictures always come from here, even
 * when Meilisearch (optional, see lib/meilisearch.ts) picks the products.
 */
import { getProductsFiltered, type ProductWithVariants } from "@/lib/queries/products";
import { getCategoryFlat } from "@/lib/queries/categories";
import { vectorSearchProducts } from "@/lib/meilisearch";
import { isRenderableImage } from "@/lib/images";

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

/** Longer than any catalogue this keyword search suits; past it, set up Meilisearch. */
const MAX_PRODUCTS = 1000;

const STOP_WORDS = new Set(
  ("the and for with under over below best cheap cheapest good need want buy have you any show find price egp " +
    "عايز عاوز عايزه محتاج محتاجه ممكن عندك عندكم فيه في من علي عن مع تحت اقل ارخص احسن افضل كويس سعر جنيه حاجه")
    .split(" "),
);

/** Common words for things the catalogue calls something else. */
const ALIASES: Record<string, string> = {
  headphone: "earbud", headset: "earbud", earphone: "earbud", cover: "case",
  شواحن: "شاحن", كفر: "جراب",
};

/** Lower case, one spelling per Arabic letter, no "the", no plural ending. */
function toWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[\u064b-\u0652\u0640]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .split(/[^\p{L}\p{N}.]+/u)
    .map((w) => w.replace(/^\.+|\.+$/g, "").replace(/^(ال|لل)(?=.{3})/, ""))
    .filter((w) => w.length > 1 && !STOP_WORDS.has(w))
    .map((w) => (w.length > 3 ? w.replace(/(?<=[a-z])s$|ات$|ه$/, "") : w))
    .map((w) => ALIASES[w] ?? w);
}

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
  const other = locale === "ar" ? "en" : "ar";
  const [items, otherItems, categories, otherCategories] = await Promise.all([
    getProductsFiltered({ locale, pageSize: MAX_PRODUCTS }),
    getProductsFiltered({ locale: other, pageSize: MAX_PRODUCTS }),
    getCategoryFlat(locale),
    getCategoryFlat(other),
  ]);
  const otherName = new Map(otherItems.map((i) => [i.product.id, i.product.name]));
  const category = new Map(categories.map((c) => [c.id, c]));
  const otherCategory = new Map(otherCategories.map((c) => [c.id, c.name]));

  return items.flatMap((item) => {
    const product = toChatProduct(item);
    if (!product) return [];
    const cat = item.product.category_id ? category.get(item.product.category_id) : undefined;
    const text = [product.name, otherName.get(product.id), product.brand, cat?.name, cat?.slug, cat && otherCategory.get(cat.id)];
    return [{ product, words: [...new Set(toWords(text.filter(Boolean).join(" ")))], category: cat?.name }];
  });
}

/** Best matches first. A rare word ("earbuds") counts for more than a common one ("wireless"). */
function rank(entries: Entry[], intent: string): Entry[] {
  const scores = new Map<Entry, number>();
  for (const word of new Set(toWords(intent))) {
    const hits = entries.filter((e) => e.words.some((w) => w.startsWith(word)));
    for (const e of hits) scores.set(e, (scores.get(e) ?? 0) + Math.log(1 + entries.length / hits.length));
  }
  const best = Math.max(0, ...scores.values());
  return [...scores]
    .filter(([, score]) => score >= best * 0.6) // drop those that only share a common word
    .sort(([a, x], [b, y]) => y - x || a.product.price - b.product.price)
    .map(([e]) => e);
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
