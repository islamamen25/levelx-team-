"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { SUPPORT_EMAIL, WHATSAPP_NUMBER } from "@/lib/contact";
import { ENABLED_PAYMENT_METHODS } from "@/lib/payment-methods";
import { Logo } from "@/components/layout/logo";

interface FooterProps {
  locale: string;
}

const SOCIAL_LINK =
  "flex h-9 w-9 items-center justify-center rounded-full bg-bg-card text-text-secondary transition-colors hover:bg-bg-card-alt hover:text-text-primary";

const TEXT_LINK = "text-sm text-text-secondary transition-colors hover:text-text-primary hover:underline";

/**
 * White footer with a hairline on top, as on Back Market: the page has no dark
 * blocks, so the footer is set apart by the rule and its grey social discs, not by
 * a colour change.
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
   * /returns and /privacy came back on 2026-12-15; their text is in lib/policies.ts.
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
            {/* Social icons */}
            <div className="mt-5 flex gap-2">
              {/* Instagram */}
              <a href="#" aria-label="Instagram" className={SOCIAL_LINK}>
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="2" y="2" width="20" height="20" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/></svg>
              </a>
              {/* YouTube */}
              <a href="#" aria-label="YouTube" className={SOCIAL_LINK}>
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M22.54 6.42a2.78 2.78 0 0 0-1.95-1.96C18.88 4 12 4 12 4s-6.88 0-8.59.46A2.78 2.78 0 0 0 1.46 6.42 29 29 0 0 0 1 12a29 29 0 0 0 .46 5.58A2.78 2.78 0 0 0 3.41 19.6C5.12 20 12 20 12 20s6.88 0 8.59-.46a2.78 2.78 0 0 0 1.95-1.95A29 29 0 0 0 23 12a29 29 0 0 0-.46-5.58z"/><polygon points="9.75 15.02 15.5 12 9.75 8.98 9.75 15.02" fill="currentColor" stroke="none"/></svg>
              </a>
              {/* X / Twitter */}
              <a href="#" aria-label="X" className={SOCIAL_LINK}>
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>
              </a>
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
                {WHATSAPP_NUMBER ? (
                  <a
                    href={`https://wa.me/2${WHATSAPP_NUMBER}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    dir="ltr"
                    className={TEXT_LINK}
                  >
                    {WHATSAPP_NUMBER}
                  </a>
                ) : (
                  t("whatsappSoon")
                )}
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
