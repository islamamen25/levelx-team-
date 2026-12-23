import { useTranslations } from "next-intl";
import type { OrderStatus } from "@/lib/queries/orders";

/** The dot's colour. The text stays Graphite, so the status never depends on colour alone. */
const DOT: Record<OrderStatus, string> = {
  pending:   "bg-status-warning",
  confirmed: "bg-text-primary",
  shipped:   "bg-text-primary",
  delivered: "bg-status-success",
  cancelled: "bg-status-danger",
};

/** An order's status, in the customer's words (the dashboard has its own labels). */
export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const t = useTranslations("orders.status");
  return (
    <span className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full bg-bg-card px-3 py-1 text-xs font-semibold text-text-primary">
      <span className={`h-2 w-2 rounded-full ${DOT[status]}`} aria-hidden />
      {t(status)}
    </span>
  );
}
