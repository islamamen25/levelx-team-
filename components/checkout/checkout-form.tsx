"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Banknote, ShieldCheck, PackageCheck, CheckCircle2, ShoppingBag, Minus, Plus, Trash2 } from "lucide-react";
import { cartLimit, useCartHydrated, useCartStore, type CartItem } from "@/lib/cart-store";
import { formatEGP } from "@/lib/format";
import { normalizeEgyptMobile } from "@/lib/phone";
import { EMPTY_DETAILS, fillBlanks, savedDetails, toMetadata, type CheckoutDetails } from "@/lib/checkout-details";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { computeShipping, type DeliveryConfig } from "@/lib/delivery";
import { describeColor } from "@/lib/colors";
import { EGYPT_GOVERNORATES } from "@/lib/egypt-governorates";
import type { User } from "@supabase/supabase-js";
import { AreaField } from "@/components/checkout/area-field";
import { BidiName } from "@/components/ui/bidi-name";
import { cn } from "@/lib/utils";

interface CheckoutFormProps {
  locale: string;
  /** Delivery-fee rules from store_configuration — the *display* side. The
   *  authoritative figure is recomputed in create_cod_order() from the same row. */
  delivery: DeliveryConfig;
}

const inputClass =
  "w-full rounded-xl border border-[var(--color-iron)] bg-white px-4 py-3 text-sm text-ceramic placeholder:text-slate focus:border-[var(--color-action)] focus:outline-none focus:ring-2 focus:ring-[var(--color-action)]/15 transition-colors";

const labelClass = "block text-xs font-semibold uppercase tracking-wider text-slate mb-1.5";

export function CheckoutForm({ locale, delivery }: CheckoutFormProps) {
  const t = useTranslations("checkout");
  const tCond = useTranslations("condition");
  const [placedNumber, setPlacedNumber] = useState<string | null>(null);
  const [submitting,   setSubmitting]   = useState(false);
  const [error,        setError]        = useState<string | null>(null);
  const [phoneInvalid, setPhoneInvalid] = useState(false);
  const [details,      setDetails]      = useState(EMPTY_DETAILS);
  /** undefined until we know whether someone is signed in. */
  const [user,         setUser]         = useState<User | null>();
  const filledFor = useRef<string | null>(null);
  const { governorate } = details;

  // Who is signed in is read in the browser, like the header does, so this page stays
  // static. Next.js keeps the page alive when the customer leaves it and runs this again
  // when they come back, so a sign-in or sign-out in between is noticed.
  useEffect(() => {
    let current = true;
    createSupabaseBrowserClient().auth.getUser().then(({ data }) => {
      if (!current) return;
      // Someone else's details must not stay in the form on a shared device.
      const changed = filledFor.current !== null && filledFor.current !== data.user?.id;
      filledFor.current = data.user?.id ?? null;
      setUser(data.user);
      setDetails((typed) => {
        const start = changed ? EMPTY_DETAILS : typed;
        return data.user ? fillBlanks(start, savedDetails(data.user)) : start;
      });
    });
    return () => { current = false; };
  }, []);

  // The page also keeps its state, so a customer who ordered, shopped on and came back to
  // check out again found the first order's "Order received!" and no form. Leaving the
  // page ends that screen.
  useLayoutEffect(() => () => {
    setPlacedNumber(null);
    setError(null);
  }, []);

  const hydrated   = useCartHydrated();
  const items      = useCartStore((s) => s.items);
  const updateQty  = useCartStore((s) => s.updateQty);
  const setStock   = useCartStore((s) => s.setStock);
  const removeItem = useCartStore((s) => s.removeItem);
  const clearCart  = useCartStore((s) => s.clearCart);

  const subtotal = items.reduce((s, i) => s + i.price * i.qty, 0);
  // VAT is no longer a line item — it is baked into product prices. The delivery
  // fee is computed from the store's rules; the server recomputes it independently.
  const shipping = computeShipping(subtotal, governorate, delivery);
  const total    = subtotal + shipping;

  /** Ties an input to its place in `details`. */
  function field(key: keyof CheckoutDetails) {
    return {
      id: key,
      name: key,
      value: details[key],
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
        setDetails((d) => ({ ...d, [key]: e.target.value })),
    };
  }

  /** The area goes with the old governorate, and so does a street filled in from the last
   *  order: left there, it is easy to overlook. One typed just now is kept. */
  function changeGovernorate(next: string) {
    const savedStreet = user && savedDetails(user).address;
    setDetails((d) => ({
      ...d,
      governorate: next,
      city: "",
      address: d.address === savedStreet ? "" : d.address,
    }));
  }

  /** "Excellent · 128GB · Black", leaving out whatever the product does not have. */
  function describeLine({ condition, specs, colour }: CartItem): string {
    return [
      tCond(condition.toLowerCase() as "fair" | "good" | "excellent" | "premium"),
      specs === condition ? "" : specs,
      colour && describeColor(colour, locale).label,
    ].filter(Boolean).join(" · ");
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    const form  = e.currentTarget;
    const fd    = new FormData(form);
    const phone = normalizeEgyptMobile(details.phone);
    function rejectPhone() {
      setPhoneInvalid(true);
      form.querySelector<HTMLInputElement>("#phone")?.focus();
    }
    if (!phone) {
      rejectPhone();
      return;
    }
    setSubmitting(true);

    const payload = {
      customer_name: `${details.firstName} ${details.lastName}`.trim(),
      phone,
      address:       details.address.trim(),
      city:          details.city.trim(),
      governorate,
      email:         details.email.trim(),
      notes:         String(fd.get("notes") ?? "").trim(),
      // Prices deliberately omitted — the server recomputes them from the DB.
      items: items.map((i) => ({ variant_id: i.variantId, qty: i.qty })),
    };

    try {
      const res  = await fetch("/api/orders", {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify(payload),
      });
      const data = await res.json().catch(() => null);

      if (!res.ok) {
        // Every non-OK response used to collapse into errorGeneric. A rate-limited
        // customer was told "something went wrong" and retried, extending their own
        // lockout; a validation failure never said which field was wrong.
        // 429 = rate limit, 422 = Zod rejection, 409 = stale cart (see api/orders).
        const short = data?.error === "INSUFFICIENT_STOCK"
          ? items.find((i) => i.variantId === data.variant_id)
          : undefined;
        if (data?.error === "ORDER_LIMIT")          setError(t("errorOrderLimit"));
        else if (data?.error === "ORDER_TOO_LARGE") setError(t("errorTooLarge"));
        else if (res.status === 429) setError(t("errorRateLimited"));
        else if (res.status === 422) {
          if (data?.error?.fieldErrors?.phone) rejectPhone();
          setError(t("errorValidation"));
        }
        else if (short) {
          // Isolated (U+2068…U+2069): a Latin product name inside the Arabic sentence
          // would otherwise drag the number next to it to the wrong side.
          const name = `\u2068${short.productName}\u2069`;
          setStock(short.variantId, data.available);
          setError(data.available > 0
            ? t("errorStock", { name, count: data.available })
            : t("errorSoldOut", { name }));
        }
        else if (res.status === 409) setError(t("errorUnavailable"));
        else setError(t("errorGeneric"));
        return;
      }

      // Only clear the cart once the order is safely persisted.
      setPlacedNumber(data.order_number);
      clearCart();

      // Remembered for the next order. Not waited for: the order is already in, and a
      // failure here only means typing the details again.
      if (user) {
        void createSupabaseBrowserClient()
          .auth.updateUser({ data: toMetadata({ ...details, phone }) })
          .then(({ data }) => { if (data.user) setUser(data.user); });
      }
    } catch {
      setError(t("errorGeneric"));
    } finally {
      setSubmitting(false);
    }
  }

  // ── Saved basket not read yet ──────────────────────
  // Blank rather than "Your basket is empty", which flashed before the items appeared.
  if (!hydrated) return <div className="min-h-screen" aria-busy="true" />;

  // ── Empty cart screen ──────────────────────────────
  if (items.length === 0 && !placedNumber) {
    return (
      <div className="container-px mx-auto flex flex-col items-center justify-center py-24 text-center">
        <ShoppingBag className="h-16 w-16 text-[var(--color-iron)]" strokeWidth={1.5} />
        <h1 className="mt-6 text-2xl font-extrabold text-ceramic">{t("emptyCart")}</h1>
        <p className="mt-2 text-sm text-slate">{t("emptyCartSub")}</p>
        <Link
          href="/products"
          locale={locale as "en" | "ar"}
          className="mt-6 rounded-full bg-[var(--color-action)] px-6 py-3 text-sm font-bold text-white transition hover:bg-[var(--color-action-hover)]"
        >
          {t("continueShopping")}
        </Link>
      </div>
    );
  }

  // ── Order placed screen ────────────────────────────
  if (placedNumber) {
    return (
      <div className="container-px mx-auto flex flex-col items-center justify-center py-24 text-center">
        <CheckCircle2 className="h-16 w-16 text-status-success" strokeWidth={1.5} />
        <h1 className="mt-6 text-2xl font-extrabold text-ceramic">{t("orderPlaced")}</h1>

        {/* The order number is the customer's only handle on this order — they
            read it back to us on the phone, so make it prominent and copyable. */}
        <div className="mt-5 rounded-2xl border border-[var(--color-iron)] bg-white px-6 py-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate">
            {t("orderNumberLabel")}
          </p>
          <p dir="ltr" className="mt-1 select-all font-mono text-lg font-extrabold text-ceramic">
            {placedNumber}
          </p>
        </div>

        <p className="mt-4 max-w-sm text-sm text-slate">{t("orderConfirmCall")}</p>
        <Link
          href="/"
          locale={locale as "en" | "ar"}
          className="mt-6 rounded-full bg-[var(--color-action)] px-6 py-3 text-sm font-bold text-white transition hover:bg-[var(--color-action-hover)]"
        >
          {t("backToStore")}
        </Link>
      </div>
    );
  }

  // ── Main checkout ──────────────────────────────────
  return (
    <div className="container-px mx-auto py-8 md:py-12">
      <h1
        className="mb-8 text-ceramic"
        style={{ fontSize: "clamp(1.5rem, 2.5vw, 2rem)", fontWeight: 800, letterSpacing: "-0.015em" }}
      >
        {t("title")}
      </h1>

      {/* Grid: summary LEFT, form RIGHT */}
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[380px_1fr] xl:grid-cols-[420px_1fr]">

        {/* ── Order Summary ── */}
        <div className="order-2 lg:order-1 lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-2xl border border-[var(--color-iron)] bg-white p-6">
            <h2 className="mb-5 text-sm font-bold text-ceramic">{t("orderSummary")}</h2>

            {/* Item list */}
            <ul className="mb-5 space-y-4">
              {items.map((item) => (
                <li key={item.key} className="flex items-start gap-3">
                  {item.image ? (
                    // The name is right beside it, so the photo adds nothing to read out.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.image}
                      alt=""
                      className="h-16 w-16 flex-shrink-0 rounded-xl border border-[var(--color-iron)] bg-white object-contain p-1"
                    />
                  ) : (
                    <div
                      className="h-16 w-16 flex-shrink-0 rounded-xl border border-[var(--color-iron)] bg-bg-card-alt"
                      aria-hidden
                    />
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate">{item.brand}</p>
                    <p dir="auto" className="text-sm font-semibold text-ceramic leading-snug"><BidiName text={item.productName} /></p>
                    <p className="mt-0.5 text-[11px] text-slate">{describeLine(item)}</p>
                    {/* Qty stepper */}
                    <div className="mt-1.5 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => updateQty(item.key, item.qty - 1)}
                        className="flex h-6 w-6 items-center justify-center rounded-full border border-[var(--color-iron)] text-ceramic transition hover:border-ceramic disabled:opacity-40"
                        disabled={item.qty <= 1}
                      >
                        <Minus className="h-3 w-3" strokeWidth={2.5} />
                      </button>
                      <span className="w-5 text-center text-xs font-semibold text-ceramic">{item.qty}</span>
                      {/* place_cod_order() REJECTS a quantity above the stock (or above
                          MAX_QTY) rather than clamping, so letting the stepper run past it just
                          buys a failure after the whole form is filled in. */}
                      <button
                        type="button"
                        onClick={() => updateQty(item.key, item.qty + 1)}
                        disabled={item.qty >= cartLimit(item.stock)}
                        className="flex h-6 w-6 items-center justify-center rounded-full border border-[var(--color-iron)] text-ceramic transition hover:border-ceramic disabled:opacity-40"
                      >
                        <Plus className="h-3 w-3" strokeWidth={2.5} />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeItem(item.key)}
                        className="ms-auto flex h-6 w-6 items-center justify-center rounded-full text-slate transition hover:text-status-danger"
                        aria-label="Remove"
                      >
                        <Trash2 className="h-3.5 w-3.5" strokeWidth={2} />
                      </button>
                    </div>
                    {item.stock !== undefined && item.qty >= item.stock && (
                      <p className="mt-1 text-[11px] font-semibold text-status-warning">
                        {t("stockLimit", { count: item.stock })}
                      </p>
                    )}
                  </div>
                  <span className="text-sm font-bold text-ceramic">{formatEGP(item.price * item.qty, locale)}</span>
                </li>
              ))}
            </ul>

            {/* Totals */}
            <div className="space-y-2.5 border-t border-[var(--color-iron)] pt-4">
              <div className="flex justify-between text-sm">
                <span className="text-slate">{t("subtotal")}</span>
                <span className="font-semibold text-ceramic">{formatEGP(subtotal, locale)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-slate">{t("shippingFee")}</span>
                {shipping > 0 ? (
                  <span className="font-semibold text-ceramic">{formatEGP(shipping, locale)}</span>
                ) : (
                  <span className="font-semibold text-[var(--color-action)]">{t("shippingFree")}</span>
                )}
              </div>
              <div className="flex justify-between border-t border-[var(--color-iron)] pt-3 text-base font-extrabold text-ceramic">
                <span>{t("total")}</span>
                <span>{formatEGP(total, locale)}</span>
              </div>
            </div>

            {/* Trust row — COD signals; the previous SSL/Encrypted/Buyer-protection
                trio described card payment, which no longer happens here. */}
            <div className="mt-5 flex items-center justify-center gap-4 border-t border-[var(--color-iron)] pt-4">
              {[
                { Icon: Banknote,     label: t("trustNoPrepay") },
                { Icon: PackageCheck, label: t("trustInspect")  },
                { Icon: ShieldCheck,  label: t("trustReturns")  },
              ].map(({ Icon, label }) => (
                <div key={label} className="flex items-center gap-1 text-[10px] text-slate">
                  <Icon className="h-3.5 w-3.5 flex-shrink-0 text-[var(--color-action)]" strokeWidth={2} />
                  {label}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ── Checkout Form ── */}
        <div className="order-1 lg:order-2">
          {/* Who is ordering. Invisible until we know, so a signed-in customer never sees
              "continue as guest" flash past. */}
          <div
            className={cn(
              "mb-6 rounded-2xl border border-[var(--color-iron)] bg-white p-5",
              user === undefined && "invisible",
            )}
          >
            {user ? (
              <>
                <p className="text-base font-bold text-ceramic">
                  {t("accountHeading", { name: `\u2068${savedDetails(user).firstName}\u2069` })}
                </p>
                <p className="mt-1 text-sm text-slate">
                  {t(savedDetails(user).address ? "accountSaved" : "accountNew")}
                </p>
                <p className="mt-2 break-words text-xs text-slate">
                  {t("accountSignedIn", { email: `\u2068${user.email ?? ""}\u2069` })}
                </p>
              </>
            ) : (
              <>
                <p className="text-base font-bold text-ceramic">{t("guestHeading")}</p>
                <p className="mt-1 text-sm text-slate">{t("guestSub")}</p>
                <p className="mt-2 text-xs text-slate">
                  {t("haveAccount")}{" "}
                  <Link
                    href={{ pathname: "/login", query: { next: `/${locale}/checkout` } }}
                    locale={locale as "en" | "ar"}
                    className="font-semibold text-[var(--color-action)] hover:underline"
                  >
                    {t("signIn")}
                  </Link>
                </p>
              </>
            )}
          </div>

          <form onSubmit={handleSubmit} className="space-y-8">
            {/* Contact */}
            <section>
              <h2 className="mb-4 text-sm font-bold uppercase tracking-wider text-ceramic">
                {t("contact")}
              </h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="firstName" className={labelClass}>{t("firstName")}</label>
                  <input {...field("firstName")} required type="text" autoComplete="given-name" className={inputClass} />
                </div>
                <div>
                  <label htmlFor="lastName" className={labelClass}>{t("lastName")}</label>
                  <input {...field("lastName")} required type="text" autoComplete="family-name" className={inputClass} />
                </div>
                <div className="sm:col-span-2">
                  {/* Not required: for COD the phone is the contact that matters,
                      and many Egyptian customers order without an email address. */}
                  <label htmlFor="email" className={labelClass}>{t("email")}</label>
                  <input {...field("email")} type="email" autoComplete="email" className={inputClass} />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="phone" className={labelClass}>{t("phone")}</label>
                  <input
                    {...field("phone")}
                    required
                    type="tel"
                    dir="ltr"
                    autoComplete="tel"
                    placeholder="01X XXXX XXXX"
                    className={inputClass}
                    aria-invalid={phoneInvalid}
                    aria-describedby={phoneInvalid ? "phone-error" : undefined}
                    onChange={(e) => {
                      field("phone").onChange(e);
                      setPhoneInvalid(false);
                    }}
                    // Said as soon as the field is left, not only after the whole form.
                    onBlur={() => setPhoneInvalid(details.phone.trim() !== "" && !normalizeEgyptMobile(details.phone))}
                  />
                  {phoneInvalid && (
                    <p id="phone-error" role="alert" className="mt-1.5 text-xs font-semibold text-status-danger">
                      {t("errorPhone")}
                    </p>
                  )}
                </div>
              </div>
            </section>

            {/* Delivery address */}
            <section>
              <h2 className="mb-4 text-sm font-bold uppercase tracking-wider text-ceramic">
                {t("shipping")}
              </h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  {/* Governorate drives the delivery fee — see computeShipping() and
                      the store's Delivery settings. Controlled so the summary updates live. */}
                  <label htmlFor="governorate" className={labelClass}>{t("governorate")}</label>
                  <select
                    {...field("governorate")}
                    onChange={(e) => changeGovernorate(e.target.value)}
                    required
                    className={inputClass}
                  >
                    <option value="" disabled>{t("governoratePlaceholder")}</option>
                    {EGYPT_GOVERNORATES.map((g) => (
                      <option key={g.value} value={g.value}>
                        {locale === "ar" ? g.ar : g.en}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="city" className={labelClass}>{t("city")}</label>
                  <AreaField
                    key={governorate}
                    governorate={governorate}
                    value={details.city}
                    onChange={(city) => setDetails((d) => ({ ...d, city }))}
                    className={inputClass}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="address" className={labelClass}>{t("address")}</label>
                  <input {...field("address")} required type="text" autoComplete="street-address" placeholder={t("addressPlaceholder")} className={inputClass} />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="notes" className={labelClass}>{t("notes")}</label>
                  <textarea
                    id="notes"
                    name="notes"
                    rows={2}
                    maxLength={1000}
                    placeholder={t("notesPlaceholder")}
                    className={inputClass}
                  />
                </div>
              </div>
            </section>

            {/* Payment — Cash on Delivery only.
                This section previously collected card number, expiry and CVC in
                plain inputs while the form submitted nothing anywhere. Card
                collection is removed rather than wired up: taking card details
                belongs behind Paymob, which is not integrated yet. */}
            <section>
              <h2 className="mb-4 text-sm font-bold uppercase tracking-wider text-ceramic">
                {t("payment")}
              </h2>
              <div className="flex items-start gap-3 rounded-2xl border border-[var(--color-action)] bg-[var(--color-action-soft)] p-4">
                <Banknote className="mt-0.5 h-5 w-5 flex-shrink-0 text-[var(--color-action)]" strokeWidth={2} aria-hidden />
                <div>
                  <p className="text-sm font-bold text-ceramic">{t("codTitle")}</p>
                  <p className="mt-1 text-xs leading-relaxed text-slate">{t("codNotice")}</p>
                </div>
              </div>
            </section>

            {/* Submit */}
            <div>
              {error && (
                <p role="alert" className="mb-3 rounded-xl bg-bg-card px-4 py-3 text-center text-sm font-semibold text-status-danger">
                  {error}
                </p>
              )}
              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-[var(--color-action)] py-4 text-sm font-bold text-white transition-colors hover:bg-[var(--color-action-hover)] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Banknote className="h-4 w-4" strokeWidth={2.5} aria-hidden />
                {submitting ? t("placing") : `${t("placeOrder")} · ${formatEGP(total, locale)}`}
              </button>
              <p className="mt-3 text-center text-[11px] text-slate">{t("secure")}</p>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
