"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import { Package } from "lucide-react";
import { isToolUIPart, getToolName, type UIMessage } from "ai";
import { Link } from "@/i18n/navigation";
import { formatEGP } from "@/lib/format";
import { BidiName } from "@/components/ui/bidi-name";
import type { ChatProduct } from "@/lib/queries/chat-search";

export function ChatMessage({ message, locale }: { message: UIMessage; locale: string }) {
  const t = useTranslations("chat");
  const isUser = message.role === "user";

  const parts = message.parts.map((part, i) => {
    if (part.type === "text") {
      return part.text ? (
        <p key={i} dir="auto" className="whitespace-pre-wrap">
          {part.text}
        </p>
      ) : null;
    }

    if (isToolUIPart(part) && getToolName(part) === "search_products") {
      if (part.state === "output-available") {
        const { products } = part.output as { products: ChatProduct[] };
        return products.length > 0 ? <ProductCards key={i} products={products} locale={locale} /> : null;
      }
      if (part.state === "output-error") return null;
      return (
        <p key={i} className="text-xs italic text-[var(--color-slate)]">
          {t("searching")}
        </p>
      );
    }

    // The assistant is unavailable: /api/chat sends matching products only.
    if (part.type === "data-fallback") {
      const { products } = part.data as { products: ChatProduct[] };
      return (
        <div key={i}>
          <p>{t(products.length > 0 ? "fallback" : "fallbackEmpty")}</p>
          <ProductCards products={products} locale={locale} />
          <Link href="/products" className="mt-2 inline-block text-xs font-bold underline underline-offset-2">
            {t("browse")}
          </Link>
        </div>
      );
    }

    return null;
  });

  // Nothing to show yet (or ever, when the reply failed): no empty bubble.
  if (!parts.some(Boolean)) return null;

  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div
        className={[
          "max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed",
          isUser
            ? "bg-[var(--color-action)] text-white"
            : "bg-[var(--color-obsidian)] text-[var(--color-ceramic)]",
        ].join(" ")}
      >
        {parts}
      </div>
    </div>
  );
}

function ProductCards({ products, locale }: { products: ChatProduct[]; locale: string }) {
  return (
    <div className="my-2 flex flex-col gap-2">
      {products.map((p) => (
        <Link
          key={p.slug}
          href={`/products/${p.slug}`}
          className="flex items-center gap-3 rounded-xl border border-[var(--color-iron)] bg-white p-2.5 transition-colors hover:border-[var(--color-action)]"
        >
          <div className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white">
            {p.imageUrl ? (
              <Image src={p.imageUrl} alt="" fill sizes="48px" className="object-contain" />
            ) : (
              <Package className="h-5 w-5 text-[var(--color-slate)]" strokeWidth={1.5} aria-hidden />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p dir="auto" className="line-clamp-2 text-xs font-semibold text-[var(--color-ceramic)]">
              <BidiName text={p.name} />
            </p>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-[var(--color-ceramic)]">{formatEGP(p.price, locale)}</span>
              {p.originalPrice != null && (
                <span className="text-[10px] text-[var(--color-slate)] line-through">
                  {formatEGP(p.originalPrice, locale)}
                </span>
              )}
            </div>
          </div>
        </Link>
      ))}
    </div>
  );
}
