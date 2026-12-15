import { cacheLife, cacheTag } from "next/cache";
import { createSupabasePublicClient, createSupabaseServerClient } from "@/lib/supabase/server";
import { isRenderableImage } from "@/lib/images";

export type CategoryNode = {
  id: string;
  name: string;
  slug: string;
  children: CategoryNode[];
  /** Photo for the header's category menu (categories.image_url), or null. Not part of
      the get_category_tree() RPC: getCategoryTree() attaches it. */
  image?: string | null;
  /** Lucide icon name (categories.icon), shown in the menu when there's no photo. */
  icon?: string | null;
};

export type CategoryFlat = {
  id: string;
  name: string;
  slug: string;
  parent_id: string | null;
  depth: number;
  path: string;
};

export type CategoryRow = {
  id: string;
  name: string;
  slug: string;
  parent_id: string | null;
  is_visible: boolean;
  in_carousel: boolean;
  sort_order: number;
  icon: string | null;
  color_key: string | null;
  display_name: string | null;
};

/** A category as presented in the home page carousel. */
export type CarouselCategory = {
  id: string;
  name: string;
  slug: string;
  icon: string | null;
  color_key: string | null;
};

/** الاسم العربي عمود منفصل (name_ar) — فاضي/مسافات يُعامَل "غير مترجم"،
 * نفس قاعدة "الفاضي" المستخدمة في product_translations (راجع COWORK.md). */
function localizedName(name: string, nameAr: string | null | undefined, locale: string): string {
  if (locale !== "ar") return name;
  const trimmed = nameAr?.trim();
  return trimmed || name;
}

// Categories the admin picked for the home page carousel, in their order.
export async function getCarouselCategories(locale: string): Promise<CarouselCategory[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("categories");

  const supabase = createSupabasePublicClient();
  const { data, error } = await supabase
    .from("categories")
    .select("id, name, name_ar, slug, icon, color_key, display_name")
    .eq("is_visible", true)
    .eq("in_carousel", true)
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true });

  if (error) throw new Error(`getCarouselCategories: ${error.message}`);

  return (data ?? []).map((c) => ({
    id: c.id,
    // display_name lets the admin shorten a long category name for the strip
    name: c.display_name?.trim() || localizedName(c.name, c.name_ar, locale),
    slug: c.slug,
    icon: c.icon,
    color_key: c.color_key,
  }));
}

// شجرة الأقسام المتداخلة — مُخزَّنة لمدة ساعة، قابلة للإبطال بـ tag
export async function getCategoryTree(locale: string): Promise<CategoryNode[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("categories");

  const supabase = createSupabasePublicClient();
  const { data, error } = await supabase.rpc("get_category_tree", { _lang: locale });
  if (error) throw new Error(`get_category_tree: ${error.message}`);
  const tree = (data ?? []) as CategoryNode[];

  // The RPC returns names and nesting only. The header menu also shows each category's
  // photo (or its icon when it has none): one extra query, merged by id. If it fails,
  // the menu still works with names alone.
  const { data: extras, error: extrasError } = await supabase
    .from("categories")
    .select("id, icon, image_url");
  if (extrasError) {
    console.error("[getCategoryTree] photos/icons:", extrasError.message);
    return tree;
  }
  const byId = new Map(extras.map((c) => [c.id, c]));
  const attach = (nodes: CategoryNode[]): CategoryNode[] =>
    nodes.map((n) => {
      const extra = byId.get(n.id);
      return {
        ...n,
        icon:     extra?.icon ?? null,
        image:    isRenderableImage(extra?.image_url) ? extra!.image_url : null,
        children: attach(n.children ?? []),
      };
    });
  return attach(tree);
}

// قائمة مسطّحة مع depth + path — للـ Breadcrumbs وgenerateStaticParams
export async function getCategoryFlat(locale: string): Promise<CategoryFlat[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("categories");

  const supabase = createSupabasePublicClient();
  const { data, error } = await supabase.rpc("get_category_flat", { _lang: locale });
  if (error) throw new Error(`get_category_flat: ${error.message}`);
  return (data ?? []) as CategoryFlat[];
}

// قسم واحد بالـ slug
export async function getCategoryBySlug(slug: string, locale: string): Promise<CategoryFlat | null> {
  "use cache";
  cacheLife("hours");
  cacheTag("categories", `category:${slug}`);

  const supabase = createSupabasePublicClient();
  const { data, error } = await supabase
    .from("categories")
    .select("id, name, name_ar, slug, parent_id")
    .eq("slug", slug)
    .eq("is_visible", true)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  return {
    id: data.id,
    name: localizedName(data.name, data.name_ar, locale),
    slug: data.slug,
    parent_id: data.parent_id,
    depth: 0,
    path: slug,
  };
}

export type CategoryIdNode = { id: string; parent_id: string | null };

// شكل مبسّط (id + parent_id فقط) — لبناء أي قسم فرعي بدون الحاجة للاسم المترجم.
// نفس بيانات getCategoryFlat تقريباً لكن بدون locale، لأن الاستخدام هنا بنيوي فقط.
export async function getCategoryIdTree(): Promise<CategoryIdNode[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("categories");

  const supabase = createSupabasePublicClient();
  const { data, error } = await supabase
    .from("categories")
    .select("id, parent_id")
    .eq("is_visible", true);
  if (error) throw new Error(`getCategoryIdTree: ${error.message}`);
  return (data ?? []) as CategoryIdNode[];
}

/** `categoryId` plus every id in its subtree, walked via `parent_id`. Products are
 * tagged at leaf categories (e.g. "Power bank" under "Mobile Accessories"), but every
 * nav surface — home tiles, top category bar, mobile sidebar, PLP filters — links
 * root and leaf categories alike. Without this, clicking a parent category queries
 * only products tagged to that exact id and reads as empty even when its children are
 * fully stocked. */
export function collectCategoryDescendantIds(categoryId: string, nodes: CategoryIdNode[]): string[] {
  const ids = [categoryId];
  let frontier = [categoryId];
  while (frontier.length > 0) {
    const children = nodes.filter((n) => n.parent_id && frontier.includes(n.parent_id)).map((n) => n.id);
    if (children.length === 0) break;
    ids.push(...children);
    frontier = children;
  }
  return ids;
}

// كل الأقسام (بما فيها المخفية) — للـ Admin Dashboard
export async function getAllCategoriesAdmin(): Promise<CategoryRow[]> {
  // لا cache — المدير يحتاج أحدث نسخة دائماً
  // نستخدم server client لأن RLS يُخفي is_visible=false عن anon
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("categories")
    .select("id, name, slug, parent_id, is_visible, in_carousel, sort_order, icon, color_key, display_name")
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []) as CategoryRow[];
}
