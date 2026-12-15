// The new-order email: pure text building, no network and no Deno APIs.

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

export function buildOrderEmail(order: AlertOrder): { subject: string; html: string; text: string } {
  const placedAt = new Intl.DateTimeFormat("ar-EG-u-nu-latn", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Cairo",
  }).format(new Date(order.created_at));

  const address = [order.address, order.city, order.governorate].filter(Boolean).join("، ");
  const details: [string, string][] = [
    ["رقم الطلب", order.order_number],
    ["الوقت", placedAt],
    ["الاسم", order.customer_name],
    ["الموبايل", order.phone],
    ["العنوان", address],
  ];
  if (order.email) details.push(["الإيميل", order.email]);
  if (order.notes) details.push(["ملاحظات", order.notes]);

  const cell = "padding:8px;border-bottom:1px solid #e8e9ec;vertical-align:top";

  const html = `<div dir="rtl" style="font-family:Arial,sans-serif;font-size:15px;color:#1b1d21;max-width:600px">
<h2 style="margin:0 0 16px">طلب جديد · ${egp(order.total)}</h2>
<table style="width:100%;border-collapse:collapse;margin-bottom:20px">
${details
    .map(([label, value]) =>
      `<tr><td style="${cell};white-space:nowrap;color:#666">${label}</td><td style="${cell}"><bdi>${esc(value)}</bdi></td></tr>`)
    .join("\n")}
</table>
<table style="width:100%;border-collapse:collapse">
<tr><th align="right" style="${cell}">المنتج</th><th style="${cell}">الكمية</th><th align="left" style="${cell}">سعر القطعة</th><th align="left" style="${cell}">المجموع</th></tr>
${order.order_items
    .map((item) =>
      `<tr><td style="${cell}"><bdi>${esc(item.product_name)}</bdi>${
        item.sku_code ? `<br><small style="color:#666"><bdi>${esc(item.sku_code)}</bdi></small>` : ""
      }</td><td align="center" style="${cell}">${item.qty}</td><td align="left" style="${cell}">${egp(item.price)}</td><td align="left" style="${cell}">${egp(item.price * item.qty)}</td></tr>`)
    .join("\n")}
<tr><td colspan="3" style="${cell}">المجموع الفرعي</td><td align="left" style="${cell}">${egp(order.subtotal)}</td></tr>
<tr><td colspan="3" style="${cell}">التوصيل</td><td align="left" style="${cell}">${egp(order.shipping)}</td></tr>
<tr><td colspan="3" style="padding:8px"><b>الإجمالي (كاش عند الاستلام)</b></td><td align="left" style="padding:8px"><b>${egp(order.total)}</b></td></tr>
</table>
</div>`;

  const text = [
    ...details.map(([label, value]) => `${label}: ${value}`),
    "",
    ...order.order_items.map(
      (item) => `- ${item.product_name} × ${item.qty} @ ${egp(item.price)} = ${egp(item.price * item.qty)}`,
    ),
    "",
    `المجموع الفرعي: ${egp(order.subtotal)}`,
    `التوصيل: ${egp(order.shipping)}`,
    `الإجمالي: ${egp(order.total)}`,
  ].join("\n");

  return { subject: `طلب جديد ${order.order_number} · ${egp(order.total)}`, html, text };
}
