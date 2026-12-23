import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ChevronRight, MapPin } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { BidiName } from "@/components/ui/bidi-name";
import { OrderStatusBadge } from "@/components/orders/order-status-badge";
import { areasOf } from "@/lib/egypt-areas";
import { governorateLabel } from "@/lib/egypt-governorates";
import { formatDateTime, formatEGP } from "@/lib/format";
import { getMyOrder } from "@/lib/queries/orders";
import { requireCustomer } from "@/lib/supabase/require-customer";

type Props = {
  params: Promise<{ locale: string; number: string }>;
};

/** LX-YYMMDD-NNNN, as create_cod_order() writes it. */
const ORDER_NUMBER = /^LX-\d{6}-\d{4,}$/;

// The same title whether or not the order exists or is theirs.
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "orders" });
  return { title: `${t("detailTitle")} — LevelX`, robots: { index: false } };
}

export default async function MyOrderPage({ params }: Props) {
  const { locale, number } = await params;
  if (!ORDER_NUMBER.test(number)) notFound();

  const userId = await requireCustomer(locale, `/orders/${number}`);
  const [t, order] = await Promise.all([
    getTranslations({ locale, namespace: "orders" }),
    getMyOrder(userId, number),
  ]);
  if (!order) notFound();

  // Stored in Arabic. One the customer typed by hand is not in the list and shows as typed.
  const city = areasOf(order.governorate ?? "", locale)
    .find((a) => a.value === order.city)?.label ?? order.city;
  const area = [governorateLabel(order.governorate, locale), city, order.postal_code]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="min-h-screen bg-white pt-[6.5rem]">
      <div className="container-px mx-auto py-8 md:py-12">
        <div className="max-w-3xl">
          <Link
            href="/orders"
            locale={locale as "en" | "ar"}
            className="inline-flex items-center gap-1 text-sm font-semibold text-slate transition-colors hover:text-ceramic"
          >
            <ChevronRight className="h-4 w-4 ltr:rotate-180" strokeWidth={2} aria-hidden />
            {t("back")}
          </Link>

          <div className="mt-4 flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
            <div>
              <h1 className="text-2xl font-extrabold text-ceramic">{t("detailTitle")}</h1>
              <p className="mt-1 text-sm text-slate">
                <span dir="ltr" className="select-all font-mono font-bold text-ceramic">{order.order_number}</span>
                {" · "}
                {formatDateTime(order.created_at, locale)}
              </p>
            </div>
            <OrderStatusBadge status={order.status} />
          </div>

          <section className="mt-8 rounded-2xl border border-border-subtle p-5 md:p-6">
            <h2 className="text-sm font-bold text-ceramic">{t("items")}</h2>
            <ul className="mt-4 space-y-4">
              {order.order_items.map((item, i) => (
                <li key={i} className="flex items-start justify-between gap-4 text-sm">
                  <div className="min-w-0">
                    <p dir="auto" className="text-text-secondary"><BidiName text={item.product_name} /></p>
                    <p className="mt-0.5 text-xs text-slate">{t("quantity", { qty: item.qty })}</p>
                  </div>
                  <span className="shrink-0 font-semibold text-ceramic">
                    {formatEGP(item.price * item.qty, locale)}
                  </span>
                </li>
              ))}
            </ul>

            <dl className="mt-5 space-y-2 border-t border-border-subtle pt-5 text-sm">
              <Amount label={t("subtotal")} value={formatEGP(order.subtotal, locale)} />
              <Amount
                label={t("delivery")}
                value={order.shipping > 0 ? formatEGP(order.shipping, locale) : t("deliveryFree")}
              />
              {/* Only on orders from before VAT went into the product prices. */}
              {order.vat > 0 && <Amount label={t("vat")} value={formatEGP(order.vat, locale)} />}
              <div className="flex justify-between gap-4 pt-1 text-base font-extrabold text-ceramic">
                <dt>{t("total")}</dt>
                <dd>{formatEGP(order.total, locale)}</dd>
              </div>
            </dl>
            <p className="mt-1 text-xs text-slate">{t("payment")}</p>
          </section>

          <section className="mt-4 rounded-2xl border border-border-subtle p-5 md:p-6">
            <h2 className="flex items-center gap-2 text-sm font-bold text-ceramic">
              <MapPin className="h-4 w-4" strokeWidth={2} aria-hidden />
              {t("address")}
            </h2>
            <address className="mt-3 space-y-1 text-start text-sm not-italic text-text-secondary">
              <p className="font-semibold text-ceramic"><bdi>{order.customer_name}</bdi></p>
              <p><bdi>{order.address}</bdi></p>
              <p><bdi>{area}</bdi></p>
              <p><bdi dir="ltr">{order.phone}</bdi></p>
            </address>
          </section>
        </div>
      </div>
    </div>
  );
}

function Amount({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-slate">{label}</dt>
      <dd className="text-ceramic">{value}</dd>
    </div>
  );
}
