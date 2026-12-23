import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ChevronRight, Package } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { BidiName } from "@/components/ui/bidi-name";
import { OrderStatusBadge } from "@/components/orders/order-status-badge";
import { formatDateTime, formatEGP } from "@/lib/format";
import { getMyOrders, type MyOrderSummary } from "@/lib/queries/orders";
import { requireCustomer } from "@/lib/supabase/require-customer";

type Props = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "orders" });
  return { title: `${t("title")} — LevelX`, robots: { index: false } };
}

/** The signed-in customer's own orders. Orders placed as a guest have no owner and are not here. */
export default async function MyOrdersPage({ params }: Props) {
  const { locale } = await params;
  const userId = await requireCustomer(locale, "/orders");
  const [t, orders] = await Promise.all([
    getTranslations({ locale, namespace: "orders" }),
    getMyOrders(userId),
  ]);

  if (orders.length === 0) {
    return (
      <div className="min-h-screen bg-white pt-[6.5rem]">
        <div className="container-px mx-auto flex flex-col items-center justify-center py-24 text-center">
          <Package className="h-16 w-16 text-[var(--color-iron)]" strokeWidth={1.5} aria-hidden />
          <h1 className="mt-6 text-2xl font-extrabold text-ceramic">{t("empty")}</h1>
          <p className="mt-2 max-w-sm text-sm text-slate">{t("emptySub")}</p>
          <Link
            href="/products"
            locale={locale as "en" | "ar"}
            className="mt-6 rounded-full bg-[var(--color-action)] px-6 py-3 text-sm font-bold text-white transition hover:bg-[var(--color-action-hover)]"
          >
            {t("browse")}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white pt-[6.5rem]">
      <div className="container-px mx-auto py-8 md:py-12">
        <div className="max-w-3xl">
          <h1
            className="text-ceramic"
            style={{ fontSize: "clamp(1.6rem, 3vw, 2.25rem)", fontWeight: 800, letterSpacing: "-0.015em" }}
          >
            {t("title")}
          </h1>
          <ul className="mt-8 space-y-4">
            {orders.map((order) => (
              <li key={order.order_number}>
                <OrderCard order={order} locale={locale} moreItems={(count) => t("moreItems", { count })} />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

function OrderCard({ order, locale, moreItems }: {
  order: MyOrderSummary;
  locale: string;
  moreItems: (count: number) => string;
}) {
  const [first, ...rest] = order.order_items;

  return (
    <Link
      href={`/orders/${order.order_number}`}
      locale={locale as "en" | "ar"}
      className="group block rounded-2xl border border-border-subtle p-4 transition-colors hover:border-border-strong md:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <span dir="ltr" className="font-mono text-sm font-bold text-ceramic">{order.order_number}</span>
        <OrderStatusBadge status={order.status} />
      </div>
      <p className="mt-1 text-xs text-slate">{formatDateTime(order.created_at, locale)}</p>

      <div className="mt-4 flex items-end justify-between gap-4">
        <div className="min-w-0 text-sm text-text-secondary">
          {first && <p dir="auto" className="truncate"><BidiName text={first.product_name} /></p>}
          {rest.length > 0 && <p className="mt-0.5 text-xs text-slate">{moreItems(rest.length)}</p>}
        </div>
        <span className="flex shrink-0 items-center gap-1 text-base font-extrabold text-ceramic">
          {formatEGP(order.total, locale)}
          <ChevronRight className="h-4 w-4 text-slate rtl:rotate-180" strokeWidth={2} aria-hidden />
        </span>
      </div>
    </Link>
  );
}
