"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { FACEBOOK_URL, INSTAGRAM_URL, SUPPORT_EMAIL, SUPPORT_PHONE, WHATSAPP_URL } from "@/lib/contact";
import { ENABLED_PAYMENT_METHODS } from "@/lib/payment-methods";
import { Logo } from "@/components/layout/logo";
import { WHATSAPP_PATH } from "@/components/ui/whatsapp-icon";

interface FooterProps {
  locale: string;
}

/* The networks' own marks (Simple Icons 16.41, CC0; Meta allows them in one colour): 32px,
   Graphite, 28px apart, in a 48px tap area, after the owner's reference image (2026-12-17).
   On hover each takes its network's colour. A new network needs its URL in lib/contact.ts. */
const SOCIAL_LINK =
  "flex h-12 w-12 items-center justify-center rounded-full text-text-primary transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text-primary";

const SOCIAL_MARKS = [
  {
    label: "Facebook",
    href: FACEBOOK_URL,
    hover: "hover:text-social-facebook",
    path: "M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z",
  },
  {
    label: "Instagram",
    href: INSTAGRAM_URL,
    hover: "hover:text-social-instagram",
    path: "M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077",
  },
  {
    label: "WhatsApp",
    href: WHATSAPP_URL,
    hover: "hover:text-social-whatsapp",
    path: WHATSAPP_PATH,
  },
];

const TEXT_LINK = "text-sm text-text-secondary transition-colors hover:text-text-primary hover:underline";

/**
 * White footer with a hairline on top, as on Back Market: the page has no dark
 * blocks, so the footer is set apart by the rule above it, not by a colour change.
 */
export function Footer({ locale }: FooterProps) {
  const t = useTranslations("footer");
  const tn = useTranslations("nav");
  const tc = useTranslations("common");

  const year = new Date().getFullYear();

  /**
   * Every link in this footer used to 404: /categories, /deals, /about, /careers,
   * /blog, /faq, /warranty, /returns, /contact, /privacy and /terms had no route file.
   * Only routes that actually exist are listed now.
   *
   * /returns and /privacy came back on 2026-12-15; their text is in messages/*.json
   * under "policies".
   * The rest is content the business has to write (terms, company details) and stays
   * absent rather than linked-and-broken. Add the entry here when the page ships.
   */
  const columns = [
    {
      title: t("shop"),
      links: [
        { label: tn("products"), href: "/products" },
        { label: tn("categories"), href: "/categories" },
      ],
    },
    {
      title: t("support"),
      links: [
        { label: t("returns"), href: "/returns" },
        { label: t("privacy"), href: "/privacy" },
      ],
    },
  ];

  return (
    <footer className="mt-auto border-t border-border-subtle bg-bg-primary text-text-primary">
      <div className="container-px mx-auto py-14 md:py-16">
        <div className="grid grid-cols-2 gap-10 md:grid-cols-4 md:gap-12">
          {/* Brand column */}
          <div className="col-span-2 md:col-span-1">
            <Link
              href="/"
              locale={locale as "en" | "ar"}
              aria-label={tc("brand")}
              className="inline-block"
            >
              <Logo className="text-2xl" />
            </Link>
            <p className="mt-4 max-w-[220px] text-sm leading-relaxed text-text-muted">
              {t("tagline")}
            </p>
            {/* Social marks — only the accounts the store really has (lib/contact.ts). YouTube
                and X were here with href="#"; add one back with its address. -ms-2 lines the
                first mark up with the logo and tagline above it. */}
            <div className="mt-4 -ms-2 flex gap-3">
              {SOCIAL_MARKS.map(({ label, href, hover, path }) => (
                <a
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={label === "WhatsApp" ? t("whatsapp") : label}
                  className={`${SOCIAL_LINK} ${hover}`}
                >
                  <svg className="h-8 w-8" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                    <path d={path} />
                  </svg>
                </a>
              ))}
            </div>
          </div>

          {columns.map(({ title, links }) => (
            <div key={title}>
              <p className="mb-4 text-sm font-semibold text-text-primary">{title}</p>
              <ul className="space-y-3">
                {links.map(({ label, href }) => (
                  <li key={href}>
                    <Link
                      href={href}
                      locale={locale as "en" | "ar"}
                      className={TEXT_LINK}
                    >
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          {/* Contact — the addresses are in lib/contact.ts. Full width on phones: the
              email does not fit half a small screen. */}
          <div className="col-span-2 md:col-span-1">
            <p className="mb-4 text-sm font-semibold text-text-primary">{t("contact")}</p>
            <ul className="space-y-3 text-sm text-text-secondary">
              <li>
                {t("email")}:{" "}
                <a href={`mailto:${SUPPORT_EMAIL}`} dir="ltr" className={TEXT_LINK}>
                  {SUPPORT_EMAIL}
                </a>
              </li>
              <li>
                {t("whatsapp")}:{" "}
                <a
                  href={WHATSAPP_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  dir="ltr"
                  className={TEXT_LINK}
                >
                  {SUPPORT_PHONE}
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="mt-12 border-t border-border-subtle pt-8">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <p className="text-xs text-text-muted">
              © {year} {tc("brand")}. {t("rights")}
            </p>
            {/* /terms link removed with the rest — it 404'd too. */}
            {/* A "دخول الإدارة" link sat here briefly. It was the first fix for the
                dashboard having no entry point, but the navbar sign-in icon replaced
                it — two links to the same page in one layout reads as an oversight,
                and the header one is both more discoverable and less odd on a
                customer-facing footer. Do not add it back; use the navbar icon. */}
          </div>
          {/* Payment methods — driven by lib/payment-methods.ts, never a literal list.
              This previously advertised Visa, Mastercard, PayPal, Klarna and Apple Pay
              on a Cash-on-Delivery-only store. Reading from the shared list means the
              badges cannot drift from what checkout actually accepts again. */}
          <div className="mt-4 flex flex-wrap gap-2">
            {ENABLED_PAYMENT_METHODS.map(({ id, labelKey }) => (
              <span
                key={id}
                className="rounded-full border border-border-strong px-3 py-1 font-mono text-[10px] font-medium text-text-secondary"
              >
                {t(labelKey)}
              </span>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
