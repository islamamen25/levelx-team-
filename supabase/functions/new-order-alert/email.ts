// The two emails an order sends: pure text building, no network and no Deno APIs.

export type AlertOrder = {
  id: string;
  order_number: string;
  customer_name: string;
  phone: string;
  email: string | null;
  address: string;
  city: string;
  governorate: string | null;
  notes: string | null;
  subtotal: number;
  shipping: number;
  total: number;
  created_at: string;
  order_items: { product_name: string; sku_code: string | null; price: number; qty: number }[];
};

/** Everything a customer typed goes through here before it reaches the HTML. */
function esc(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function egp(amount: number): string {
  return `${Number(amount).toLocaleString("en-US", { maximumFractionDigits: 2 })} ج.م`;
}

export type Email = { subject: string; html: string; text: string; reply_to?: string };

const CELL = "padding:8px;border-bottom:1px solid #e8e9ec;vertical-align:top";

function detailsTable(details: [string, string][]): string {
  return `<table style="width:100%;border-collapse:collapse;margin-bottom:20px">
${details
    .map(([label, value]) =>
      `<tr><td style="${CELL};white-space:nowrap;color:#666">${label}</td><td style="${CELL}"><bdi>${esc(value)}</bdi></td></tr>`)
    .join("\n")}
</table>`;
}

function itemsTable(order: AlertOrder, withSku: boolean): string {
  return `<table style="width:100%;border-collapse:collapse">
<tr><th align="right" style="${CELL}">المنتج</th><th style="${CELL}">الكمية</th><th align="left" style="${CELL}">سعر القطعة</th><th align="left" style="${CELL}">المجموع</th></tr>
${order.order_items
    .map((item) =>
      `<tr><td style="${CELL}"><bdi>${esc(item.product_name)}</bdi>${
        withSku && item.sku_code ? `<br><small style="color:#666"><bdi>${esc(item.sku_code)}</bdi></small>` : ""
      }</td><td align="center" style="${CELL}">${item.qty}</td><td align="left" style="${CELL}">${egp(item.price)}</td><td align="left" style="${CELL}">${egp(item.price * item.qty)}</td></tr>`)
    .join("\n")}
<tr><td colspan="3" style="${CELL}">المجموع الفرعي</td><td align="left" style="${CELL}">${egp(order.subtotal)}</td></tr>
<tr><td colspan="3" style="${CELL}">التوصيل</td><td align="left" style="${CELL}">${egp(order.shipping)}</td></tr>
<tr><td colspan="3" style="padding:8px"><b>الإجمالي (كاش عند الاستلام)</b></td><td align="left" style="padding:8px"><b>${egp(order.total)}</b></td></tr>
</table>`;
}

function itemsText(order: AlertOrder): string[] {
  return [
    ...order.order_items.map(
      (item) => `- ${item.product_name} × ${item.qty} @ ${egp(item.price)} = ${egp(item.price * item.qty)}`,
    ),
    "",
    `المجموع الفرعي: ${egp(order.subtotal)}`,
    `التوصيل: ${egp(order.shipping)}`,
    `الإجمالي (كاش عند الاستلام): ${egp(order.total)}`,
  ];
}

function fullAddress(order: AlertOrder): string {
  return [order.address, order.city, order.governorate].filter(Boolean).join("، ");
}

/** Tells the store an order came in, with everything needed to call and deliver. */
export function buildStoreEmail(order: AlertOrder): Email {
  const placedAt = new Intl.DateTimeFormat("ar-EG-u-nu-latn", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Cairo",
  }).format(new Date(order.created_at));

  const details: [string, string][] = [
    ["رقم الطلب", order.order_number],
    ["الوقت", placedAt],
    ["الاسم", order.customer_name],
    ["الموبايل", order.phone],
    ["العنوان", fullAddress(order)],
  ];
  if (order.email) details.push(["الإيميل", order.email]);
  if (order.notes) details.push(["ملاحظات", order.notes]);

  return {
    subject: `طلب جديد ${order.order_number} · ${egp(order.total)}`,
    html: `<div dir="rtl" style="font-family:Arial,sans-serif;font-size:15px;color:#1b1d21;max-width:600px">
<h2 style="margin:0 0 16px">طلب جديد · ${egp(order.total)}</h2>
${detailsTable(details)}
${itemsTable(order, true)}
</div>`,
    text: [...details.map(([label, value]) => `${label}: ${value}`), "", ...itemsText(order)].join("\n"),
  };
}

/**
 * Tells the customer their order arrived. "Received", not "confirmed": the store confirms
 * it by phone, as the page they just saw says. An order does not record which language it
 * was placed in, so the email is in Arabic with a short English version under it.
 */
export function buildCustomerEmail(order: AlertOrder, supportEmail: string): Email {
  const details: [string, string][] = [
    ["رقم الطلب", order.order_number],
    ["الاسم", order.customer_name],
    ["الموبايل", order.phone],
    ["عنوان التوصيل", fullAddress(order)],
  ];
  const ar = {
    title: "استلمنا طلبك",
    next: "شكراً لطلبك من LevelX. هنتصل بيك قريباً لتأكيد الطلب وموعد التوصيل، وهتدفع كاش للمندوب وقت الاستلام.",
    change: "فيه بيانات غلط أو عايز تلغي الطلب؟ رد على الإيميل ده.",
  };
  const total = `EGP ${Number(order.total).toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
  const en =
    `We received your order ${order.order_number}. Total: ${total}, cash on delivery. ` +
    "We'll call you shortly to confirm it and the delivery time. " +
    "To change or cancel it, reply to this email.";

  return {
    subject: `استلمنا طلبك ${order.order_number} · LevelX`,
    reply_to: supportEmail,
    html: `<div dir="rtl" style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#1b1d21;max-width:600px">
<p dir="ltr" style="margin:0 0 20px;padding:14px 16px;background:#1b1d21;color:#fff;font-size:18px;font-weight:bold;letter-spacing:1px;text-align:center">LEVEL <span style="color:#c1f11d">X</span></p>
<h2 style="margin:0 0 8px">${ar.title}</h2>
<p style="margin:0 0 20px">${ar.next}</p>
${detailsTable(details)}
${itemsTable(order, false)}
<p style="margin:20px 0 0">${ar.change}</p>
<p dir="ltr" style="margin:24px 0 0;padding-top:16px;border-top:1px solid #e8e9ec;color:#666;font-size:13px;text-align:left">${esc(en)}</p>
</div>`,
    text: [
      ar.title, ar.next, "",
      ...details.map(([label, value]) => `${label}: ${value}`), "",
      ...itemsText(order), "",
      ar.change, "", en,
    ].join("\n"),
  };
}
