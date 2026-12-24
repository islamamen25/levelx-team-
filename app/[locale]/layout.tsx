import { Suspense } from "react";
import type { Metadata } from "next";
import { Space_Grotesk, Inter, JetBrains_Mono, Cairo, IBM_Plex_Sans_Arabic } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { SmoothScroll } from "@/components/providers/smooth-scroll";
import { ChatWidget } from "@/components/chat/chat-widget";
import { getStoreConfig, buildThemeCSS } from "@/lib/store-config";
import { getCategoryTree } from "@/lib/queries/categories";
import "../globals.css";

/* Five faces, wired into the type tokens in app/globals.css:
     font-heading → Space Grotesk (en) / Cairo (ar)
     font-body    → Inter (en) / IBM Plex Sans Arabic (ar)
     font-mono    → JetBrains Mono (Latin technical labels, spec pills)
   The variable names are deliberately NOT --font-heading/--font-body: those are the
   Tailwind theme keys, and reusing them here would make the theme reference itself. */
const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
  display: "swap",
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  display: "swap",
  // Only small labels use it; not worth a preload on every page.
  preload: false,
});

/* Arabic faces. globals.css puts them first in the stacks on /ar pages only. A single
   mixed Latin+Arabic stack can't work with next/font; the note above the type tokens
   in globals.css explains why. */
const cairo = Cairo({
  variable: "--font-cairo",
  subsets: ["arabic"],
  display: "swap",
});

const plexArabic = IBM_Plex_Sans_Arabic({
  variable: "--font-plex-arabic",
  subsets: ["arabic"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export const metadata: Metadata = {
  title: "LevelX — Premium Electronics & Accessories",
  description:
    "Smartphones, laptops, accessories and more. A warranty on most devices, 30-day returns, free delivery.",
};

type Props = {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
};

export default async function LocaleLayout({ children, params }: Props) {
  const { locale } = await params;

  if (!routing.locales.includes(locale as "en" | "ar")) {
    notFound();
  }

  // يُمكّن static rendering في next-intl بدون قراءة request headers
  setRequestLocale(locale);

  const [messages, storeConfig, categories] = await Promise.all([
    getMessages({ locale }),
    getStoreConfig(),
    getCategoryTree(locale),
  ]);

  // The policy pages read their long texts on the server. Left out here so that they are not
  // downloaded with every page of the store.
  const clientMessages = Object.fromEntries(
    Object.entries(messages).filter(([namespace]) => namespace !== "policies"),
  );

  const dir      = locale === "ar" ? "rtl" : "ltr";
  const themeCSS = buildThemeCSS(storeConfig.theme);
  const fontVars = [
    spaceGrotesk.variable,
    inter.variable,
    jetbrainsMono.variable,
    cairo.variable,
    plexArabic.variable,
  ].join(" ");

  return (
    <html
      lang={locale}
      dir={dir}
      className={`${fontVars} h-full antialiased`}
      data-locale={locale}
    >
      <head>
        {/* ── Builder theme vars (--brand-*). They no longer override the design
            tokens — see buildThemeCSS(). ── */}
        <style dangerouslySetInnerHTML={{ __html: themeCSS }} />
      </head>
      {/* Arabic needs no font override here: the font-body / font-heading stacks
          fall through to IBM Plex Sans Arabic / Cairo per glyph (globals.css). */}
      <body className="min-h-full flex flex-col bg-bg-primary text-text-primary font-body overflow-x-hidden">
        <NextIntlClientProvider messages={clientMessages}>
          <SmoothScroll>
            {/* Navbar reads useSearchParams() (to preserve query params like
                ?id= across the locale switcher) — that hook requires a
                Suspense boundary in the App Router or Next.js errors at
                build time. */}
            <Suspense fallback={null}>
              <Navbar
                locale={locale}
                categories={categories}
                searchHint={storeConfig.theme[locale === "ar" ? "search_hint_ar" : "search_hint_en"]}
              />
            </Suspense>
            <main className="flex-1">
              <Suspense fallback={null}>{children}</Suspense>
            </main>
            <Suspense fallback={null}>
              <Footer locale={locale} />
            </Suspense>
            {/* Reads usePathname(), which a route such as orders/[number] only knows at
                request time: without the boundary its build fails. */}
            <Suspense fallback={null}>
              <ChatWidget />
            </Suspense>
          </SmoothScroll>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
