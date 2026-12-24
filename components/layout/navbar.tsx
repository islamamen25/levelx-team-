"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { usePathname, useSearchParams } from "next/navigation";
import Form from "next/form";
import { Link } from "@/i18n/navigation";
import { useScrolled } from "@/hooks/use-scrolled";
import { Search, ShoppingBag, Menu, X, ChevronRight, User } from "lucide-react";
import { Sheet, SheetContent, SheetClose } from "@/components/ui/sheet";
import { CategoryBar } from "@/components/layout/category-bar";
import { Logo } from "@/components/layout/logo";
import type { CategoryNode } from "@/lib/queries/categories";
import { useCartHydrated, useCartStore } from "@/lib/cart-store";
import { WHATSAPP_URL } from "@/lib/contact";
import { cn } from "@/lib/utils";
import { AuthDrawer } from "@/components/auth/auth-drawer";
import { AccountMenu } from "@/components/auth/account-menu";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { User as SupabaseUser } from "@supabase/supabase-js";

interface NavbarProps {
  locale: string;
  categories: CategoryNode[];
}

// Only routes that exist. This list previously held /deals and /about too, which meant
// three of the four mobile menu entries were 404s — effectively no working mobile nav.
const NAV_LINKS = [
  { key: "products" as const, href: "/products" },
  { key: "categories" as const, href: "/categories" },
] as const;

interface SearchFormProps {
  locale: string;
  /** The search being shown now, or "" when there is none. */
  query: string;
  className?: string;
  autoFocus?: boolean;
  onSearch?: () => void;
}

/** The product search bar: opens /products?q=…, where the search itself runs. It is a plain
    GET form underneath, so it also works before the page's JavaScript has loaded. */
function SearchForm({ locale, query, className, autoFocus, onSearch }: SearchFormProps) {
  const t = useTranslations("nav");
  const tc = useTranslations("common");

  return (
    <Form
      key={query} // the field follows the URL: Back, a new search, leaving the results
      action={`/${locale}/products`}
      role="search"
      onSubmit={(e) => {
        const input = e.currentTarget.elements.namedItem("q") as HTMLInputElement;
        // Nothing typed: stay here. On a results page, though, it means "show everything".
        if (!input.value.trim() && !query) {
          e.preventDefault();
          input.focus();
          return;
        }
        onSearch?.();
      }}
      className={cn(
        "items-center rounded-full bg-bg-card text-text-muted transition-colors focus-within:ring-2 focus-within:ring-text-primary hover:bg-bg-card-alt",
        className,
      )}
    >
      <button
        type="submit"
        aria-label={tc("search")}
        className="flex h-10 flex-shrink-0 items-center rounded-s-full pe-3 ps-5 outline-none hover:text-text-primary focus-visible:text-text-primary"
      >
        <Search className="h-4 w-4" strokeWidth={2} />
      </button>
      {/* text-base on phones: iOS zooms the page into any field smaller than 16px. */}
      <input
        type="search"
        name="q"
        defaultValue={query}
        autoFocus={autoFocus}
        maxLength={100}
        autoComplete="off"
        enterKeyHint="search"
        aria-label={tc("search")}
        placeholder={t("searchPlaceholder")}
        className="h-10 min-w-0 flex-1 truncate rounded-e-full bg-transparent pe-5 text-base text-text-primary outline-none placeholder:text-text-muted md:text-sm [&::-webkit-search-cancel-button]:hidden"
      />
    </Form>
  );
}

export function Navbar({ locale, categories }: NavbarProps) {
  const t = useTranslations("nav");
  const tc = useTranslations("common");
  const scrolled = useScrolled(8);
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  // The page the phone search row was opened on, so that it closes when the page changes.
  const [searchOpenOn, setSearchOpenOn] = useState<string | null>(null);
  const searchOpen = searchOpenOn === pathname;
  const searchQuery = pathname.endsWith("/products") ? (searchParams.get("q")?.trim() ?? "") : "";
  const cartTotal = useCartStore((s) => s.totalItems());
  const cartCount = useCartHydrated() ? cartTotal : 0;

  // Signed-in state is read client-side only, on purpose: the rest of this
  // layout tree (app/[locale]/layout.tsx) never touches cookies, which is
  // what keeps the storefront shell static under `cacheComponents` (see
  // (admin)/layout.tsx for the one place that DOES need a server-side
  // session check, and why it's scoped to just /dashboard/*).
  const [user, setUser] = useState<SupabaseUser | null>(null);
  useEffect(() => {
    const { data } = createSupabaseBrowserClient().auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  // Password sign-in/up/out are Server Actions: they change the cookie without telling
  // the browser client, and the header stays mounted through the redirect they end in. So
  // it reads the cookie again on every page change, or it would keep offering "Sign in"
  // to someone who just did. getSession() only reads the cookie; nothing is fetched.
  useEffect(() => {
    let current = true;
    createSupabaseBrowserClient().auth.getSession().then(({ data }) => {
      if (current) setUser(data.session?.user ?? null);
    });
    return () => { current = false; };
  }, [pathname]);

  const otherLocale = locale === "en" ? "ar" : "en";
  // usePathname() never includes the query string, so switching locale used
  // to silently drop it — e.g. /en/dashboard/catalog/edit?id=<uuid> became
  // /ar/dashboard/catalog/edit (no id), which 404s because that route
  // requires ?id=. Re-attach whatever search params are on the current URL.
  const query = searchParams.toString();
  const basePath = (pathname.replace(/^\/(en|ar)/, "") || "/") + (query ? `?${query}` : "");

  return (
    <header className="fixed inset-x-0 top-0 z-50 transition-shadow duration-300">
      {/* ── Row 1: Logo | Search | Actions ── */}
      <div
        className={[
          "border-b border-border-subtle transition-all duration-300",
          scrolled ? "bg-bg-primary/95 backdrop-blur-sm" : "bg-bg-primary",
        ].join(" ")}
      >
        <nav className="container-px mx-auto flex h-14 items-center md:gap-3">
          {/* Logo */}
          <Link
            href="/"
            locale={locale as "en" | "ar"}
            className="flex-shrink-0"
            aria-label={tc("brand")}
          >
            <Logo className="text-xl" />
          </Link>

          {/* Search bar — grows on desktop. A filled pill, same family as the
              category pills below, rather than an outlined field. */}
          <SearchForm locale={locale} query={searchQuery} className="hidden max-w-130 flex-1 md:flex" />

          {/* Spacer on mobile */}
          <div className="flex-1 md:hidden" />

          {/* Actions row. On phones the buttons touch and the row reaches 8px into the
              side padding: that is what fits all five beside the logo at 360px, where
              the Arabic page's "English" pill is the widest case. The icons keep their
              spacing, as each sits in the middle of a 36px button. Under 360px (small
              iPhones, or any iPhone with Display Zoom on) the search button gives up its
              place: otherwise the row is wider than the screen. Search is in the menu there. */}
          <div className="-me-2 flex items-center md:me-0 md:gap-1">
            {/* Mobile search */}
            <button
              type="button"
              aria-label={tc("search")}
              aria-expanded={searchOpen}
              onClick={() => setSearchOpenOn(searchOpen ? null : pathname)}
              className="flex h-9 w-9 items-center justify-center rounded-full text-ceramic transition-colors hover:bg-[var(--color-graphite)] max-[359px]:hidden md:hidden"
            >
              <Search className="h-[18px] w-[18px]" strokeWidth={2} />
            </button>

            {/* The trade-in pill (/trade-in, 404) and the Account button (a <button>
                with no onClick — there is no customer account system) were removed
                rather than left as controls that do nothing. "Need help?" opens the
                store's WhatsApp chat; the number is in lib/contact.ts. */}
            <a
              href={WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden whitespace-nowrap text-sm font-medium text-ceramic underline-offset-4 hover:underline lg:block lg:ps-1"
            >
              {t("help")}
            </a>

            {/* Cart */}
            <Link
              href="/checkout"
              locale={locale as "en" | "ar"}
              aria-label={tc("cart")}
              className="relative flex h-9 w-9 items-center justify-center rounded-full text-ceramic transition-colors hover:bg-[var(--color-graphite)]"
            >
              <ShoppingBag className="h-[18px] w-[18px]" strokeWidth={2} />
              {cartCount > 0 && (
                // A small Graphite badge with white text. Not neon: the header shares the
                // screen with the hero, which may be in its Signal Neon style.
                <span className="absolute end-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-graphite px-1 text-[10px] font-bold text-text-inverse">
                  {cartCount}
                </span>
              )}
            </Link>

            {/* Account — sits next to the locale pill so it is reachable from every
                page. Styled exactly like the cart control (h-9 w-9 round) so the
                action row reads as one set rather than a pill plus a stray icon.
                Signed out: opens the AuthDrawer. Signed in: opens the account menu. */}
            {user ? (
              <AccountMenu email={user.email ?? ""} locale={locale} />
            ) : (
              <button
                type="button"
                onClick={() => setAuthOpen(true)}
                aria-label={t("signIn")}
                title={t("signIn")}
                className="flex h-9 w-9 items-center justify-center rounded-full text-ceramic transition-colors hover:bg-[var(--color-graphite)]"
              >
                <User className="h-[18px] w-[18px]" strokeWidth={2} />
              </button>
            )}

            {/* Locale pill — ALWAYS visible */}
            <Link
              href={basePath}
              locale={otherLocale as "en" | "ar"}
              className="ms-1 inline-flex h-9 items-center rounded-full bg-bg-card px-2 text-xs font-bold text-text-primary transition-colors hover:bg-bg-card-alt md:ms-0 md:h-8 md:px-3"
            >
              {t("language")}
            </Link>

            {/* Mobile menu trigger */}
            <button
              type="button"
              aria-label={tc("menu")}
              onClick={() => setMobileOpen(true)}
              className="flex h-9 w-9 items-center justify-center rounded-full text-ceramic transition-colors hover:bg-[var(--color-graphite)] md:hidden"
            >
              <Menu className="h-5 w-5" strokeWidth={2} />
            </button>
          </div>
        </nav>
      </div>

      {/* ── Phone search row, opened by the search button ── */}
      {searchOpen && (
        <div className="container-px border-b border-border-subtle bg-bg-primary py-2 md:hidden">
          <SearchForm locale={locale} query={searchQuery} className="flex" autoFocus onSearch={() => setSearchOpenOn(null)} />
        </div>
      )}

      {/* ── Row 2: Category bar (desktop only) ── */}
      <div className="hidden md:block">
        <CategoryBar locale={locale} categories={categories} />
      </div>

      {/* ── Mobile Sheet ── */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent
          side={locale === "ar" ? "left" : "right"}
          className="w-[min(320px,85vw)] border-[var(--color-iron)] bg-white p-0"
        >
          <div className="flex items-center justify-between border-b border-[var(--color-iron)] px-6 py-5">
            <Logo className="text-lg" />
            <SheetClose
              aria-label={tc("close")}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-ceramic hover:bg-[var(--color-graphite)]"
            >
              <X className="h-4 w-4" strokeWidth={2} />
            </SheetClose>
          </div>

          {/* Only where the header has no room for its search button (see above). */}
          <SearchForm
            locale={locale}
            query={searchQuery}
            className="mx-4 mt-4 flex min-[360px]:hidden"
            onSearch={() => setMobileOpen(false)}
          />

          <nav className="flex flex-col overflow-y-auto px-4 py-4">
            {NAV_LINKS.map(({ key, href }) => (
              <Link
                key={key}
                href={href}
                locale={locale as "en" | "ar"}
                onClick={() => setMobileOpen(false)}
                className="group flex items-center justify-between rounded-xl px-3 py-4 text-base font-semibold text-ceramic hover:bg-[var(--color-graphite)] hover:text-[var(--color-action)]"
              >
                {t(key)}
                <ChevronRight
                  className={[
                    "h-4 w-4 text-slate transition-transform group-hover:translate-x-0.5",
                    locale === "ar" ? "rotate-180" : "",
                  ].join(" ")}
                  strokeWidth={2}
                />
              </Link>
            ))}

            {/* Categories, inline.
                CategoryBar is `hidden md:block` and this sheet never rendered it, so a
                phone user could not browse categories at all beyond the six home-page
                tiles. The tree is already fetched for the desktop bar — reuse it. */}
            {categories.length > 0 && (
              <>
                <p className="mt-4 px-3 pb-1 pt-3 text-[11px] font-bold uppercase tracking-wider text-slate">
                  {t("categories")}
                </p>
                {categories.map((cat) => (
                  <Link
                    key={cat.id}
                    href={`/category/${cat.slug}` as never}
                    locale={locale as "en" | "ar"}
                    onClick={() => setMobileOpen(false)}
                    dir="auto"
                    className="rounded-xl px-3 py-3 text-sm font-medium text-ceramic hover:bg-[var(--color-graphite)] hover:text-[var(--color-action)]"
                  >
                    {cat.name}
                  </Link>
                ))}
              </>
            )}
          </nav>

          <div className="mt-auto border-t border-[var(--color-iron)] px-6 py-5">
            <Link
              href={basePath}
              locale={otherLocale as "en" | "ar"}
              className="inline-flex h-8 items-center rounded-full border border-[var(--color-iron)] px-4 text-sm font-bold text-ceramic hover:border-[var(--color-action)] hover:text-[var(--color-action)]"
            >
              {t("language")}
            </Link>
          </div>
        </SheetContent>
      </Sheet>

      <AuthDrawer
        locale={locale}
        open={authOpen}
        onOpenChange={setAuthOpen}
        next={pathname}
      />
    </header>
  );
}
