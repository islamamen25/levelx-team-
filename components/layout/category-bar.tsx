"use client";

import { createElement, useState } from "react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { resolveIcon } from "@/lib/category-presentation";
import type { CategoryNode } from "@/lib/queries/categories";

interface CategoryBarProps {
  locale: string;
  categories: CategoryNode[];
}

/**
 * Desktop row 2 of the header: root category names as plain text on white, with a
 * menu of subcategories on hover/focus.
 *
 * 2026-12-14, at the owner's request: the names sit on the white row itself — the grey
 * pills are gone. A thin ink bar under a name marks the one you point at or are on.
 *
 * The menu is white too. When at least one subcategory of the hovered category has a
 * photo (categories.image_url, uploaded at /dashboard/categories), its children show
 * as picture cards; a child without a photo shows its icon in the same frame, so the
 * row stays even. When none has a photo, the menu is a plain list of names.
 *
 * Height: the row is h-11.5 (46px). With the two 1px borders that brings the fixed
 * header to exactly 104px (56 + 1 + 46 + 1) — the `pt-[6.5rem]` offset pages already use.
 */
export function CategoryBar({ locale, categories }: CategoryBarProps) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const pathname = usePathname();
  const isAr = locale === "ar";

  if (categories.length === 0) return null;

  const active = categories.find((c) => c.id === activeId) ?? null;
  const isCurrent = (slug: string) => pathname.endsWith(`/category/${slug}`);
  const withPhotos = !!active?.children.some((c) => c.image);

  return (
    <div
      className="relative border-b border-border-subtle bg-bg-primary"
      onMouseLeave={() => setActiveId(null)}
    >
      <div className="container-px mx-auto">
        <ul
          className="flex h-11.5 items-stretch gap-6 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          role="list"
        >
          {categories.map((cat) => {
            const current = isCurrent(cat.slug);
            const marked = current || activeId === cat.id;
            return (
              <li key={cat.id} className="flex flex-shrink-0">
                <Link
                  href={`/category/${cat.slug}` as never}
                  locale={locale as "en" | "ar"}
                  aria-current={current ? "page" : undefined}
                  className={cn(
                    "relative inline-flex items-center whitespace-nowrap text-sm text-text-primary transition-colors",
                    current ? "font-bold" : "font-medium",
                    // The marker bar sits on the row's bottom border.
                    "after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:rounded-full after:bg-text-primary after:transition-opacity",
                    marked ? "after:opacity-100" : "after:opacity-0",
                  )}
                  onMouseEnter={() => setActiveId(cat.id)}
                  onFocus={() => setActiveId(cat.id)}
                  onClick={() => setActiveId(null)}
                >
                  {cat.name}
                </Link>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Menu — only when the hovered category actually has children */}
      {active && active.children.length > 0 && (
        <div
          className="absolute inset-x-0 top-full z-50 border-b border-border-subtle bg-bg-primary shadow-[0_24px_48px_-24px_rgb(17_19_21/0.18)]"
          onMouseEnter={() => setActiveId(active.id)}
        >
          <div className="container-px mx-auto py-6">
            <div className="mb-4 flex items-baseline justify-between gap-4">
              <p className="font-heading text-lg font-bold text-text-primary">{active.name}</p>
              <Link
                href={`/category/${active.slug}` as never}
                locale={locale as "en" | "ar"}
                className="text-sm font-semibold text-text-primary underline underline-offset-4 hover:no-underline"
                onClick={() => setActiveId(null)}
              >
                {isAr ? "عرض الكل" : "See all"}
              </Link>
            </div>

            {withPhotos ? (
              <ul className="grid grid-cols-3 gap-4 sm:grid-cols-4 lg:grid-cols-6" role="list">
                {active.children.map((sub) => (
                  <li key={sub.id}>
                    <Link
                      href={`/category/${sub.slug}` as never}
                      locale={locale as "en" | "ar"}
                      onClick={() => setActiveId(null)}
                      className="group flex flex-col gap-2"
                    >
                      <span className="relative flex aspect-square items-center justify-center overflow-hidden rounded-xl border border-border-subtle bg-bg-primary transition-colors group-hover:border-text-primary">
                        {sub.image ? (
                          <Image
                            src={sub.image}
                            alt=""
                            fill
                            sizes="(max-width: 1024px) 22vw, 14vw"
                            className="object-contain p-3"
                          />
                        ) : (
                          // createElement, not <Icon />: resolveIcon returns a stable
                          // component from a static map, but the linter can't know that.
                          createElement(resolveIcon(sub.icon), {
                            className: "h-8 w-8 text-text-secondary",
                            strokeWidth: 1.5,
                            "aria-hidden": true,
                          })
                        )}
                      </span>
                      <span
                        dir="auto"
                        className="text-sm font-semibold text-text-primary underline-offset-4 group-hover:underline"
                      >
                        {sub.name}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <ul className="grid grid-cols-2 gap-x-6 gap-y-1 sm:grid-cols-3 lg:grid-cols-5" role="list">
                {active.children.map((sub) => (
                  <li key={sub.id}>
                    <Link
                      href={`/category/${sub.slug}` as never}
                      locale={locale as "en" | "ar"}
                      onClick={() => setActiveId(null)}
                      dir="auto"
                      className="block py-2 text-sm font-medium text-text-primary underline-offset-4 hover:underline"
                    >
                      {sub.name}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
