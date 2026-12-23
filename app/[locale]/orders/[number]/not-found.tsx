"use client";

// A client component for the same reason as category/[slug]/not-found.tsx: not-found gets
// no params, and here the language comes from the page.
import { useTranslations } from "next-intl";
import { PackageX } from "lucide-react";
import { Link } from "@/i18n/navigation";

/** Shown alike for an order that does not exist and for someone else's. */
export default function OrderNotFound() {
  const t = useTranslations("orders");
  return (
    <div className="min-h-screen bg-white pt-[6.5rem]">
      <div className="container-px mx-auto flex flex-col items-center justify-center py-24 text-center">
        <PackageX className="h-16 w-16 text-[var(--color-iron)]" strokeWidth={1.5} aria-hidden />
        <h1 className="mt-6 text-2xl font-extrabold text-ceramic">{t("notFound")}</h1>
        <p className="mt-2 max-w-sm text-sm text-slate">{t("notFoundSub")}</p>
        <Link
          href="/orders"
          className="mt-6 rounded-full bg-[var(--color-action)] px-6 py-3 text-sm font-bold text-white transition hover:bg-[var(--color-action-hover)]"
        >
          {t("back")}
        </Link>
      </div>
    </div>
  );
}
