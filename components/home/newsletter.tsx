"use client";

import { useState, type FormEvent } from "react";
import { CheckCircle2, ChevronDown, Loader2, Mail } from "lucide-react";
import { rateLimitMessage } from "@/lib/rate-limit-message";
import { cn } from "@/lib/utils";
import type { SectionSurface } from "@/lib/store-config";

interface NewsletterProps {
  locale: string;
  /** Builder → Newsletter → Background. Unset ⇒ "graphite". */
  surface?: SectionSurface;
}

/**
 * Class sets per background (Builder → Newsletter → Background).
 *
 * graphite (default) — the home page's one dark block. On Graphite the primary button
 *   may be neon (brand rule 3).
 * light — quiet; the button is the normal Graphite primary.
 * lime  — campaigns only, and not while the hero is in its Signal Neon style: one large
 *   neon block per page (neon budget, lib/surfaces.ts). Everything
 *   on it is Graphite.
 *
 * On Graphite the heading and body are white; only the "Learn more" toggle is #C9CCD2
 * (border-strong, 11.5 : 1).
 */
const STYLES: Record<SectionSurface, {
  card: string; heading: string; sub: string; input: string; button: string; more: string; ring: string;
}> = {
  graphite: {
    card:    "bg-brand-graphite",
    heading: "text-text-inverse",
    sub:     "text-text-inverse",
    input:   "border-transparent",
    button:  "bg-accent-lime text-text-on-lime hover:bg-accent-lime-hover",
    more:    "text-border-strong hover:text-text-inverse",
    ring:    "focus-visible:ring-text-inverse focus-visible:ring-offset-brand-graphite",
  },
  light: {
    card:    "bg-bg-panel",
    heading: "text-text-primary",
    sub:     "text-text-muted",
    input:   "border-border-strong",
    button:  "bg-action text-text-inverse hover:bg-action-hover",
    more:    "text-text-muted hover:text-text-primary",
    ring:    "focus-visible:ring-brand-graphite focus-visible:ring-offset-bg-panel",
  },
  lime: {
    card:    "bg-accent-lime",
    heading: "text-text-on-lime",
    sub:     "text-text-on-lime/75",
    input:   "border-text-on-lime/20",
    button:  "bg-action text-text-inverse hover:bg-action-hover",
    more:    "text-text-on-lime hover:text-text-on-lime/75",
    ring:    "focus-visible:ring-brand-graphite focus-visible:ring-offset-accent-lime",
  },
};

export function Newsletter({ locale, surface = "graphite" }: NewsletterProps) {
  const [expanded, setExpanded] = useState(false);
  const [email, setEmail]       = useState("");
  const [status, setStatus]     = useState<"idle" | "sending" | "done">("idle");
  const [error, setError]       = useState<string | null>(null);
  const isAr = locale === "ar";
  const s = STYLES[surface] ?? STYLES.graphite;
  const focus = cn("focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2", s.ring);

  const subscribe = async (e: FormEvent) => {
    e.preventDefault();
    if (status === "sending") return;
    setStatus("sending");
    setError(null);

    let code = 0; // 0 = the request never got an answer
    try {
      const res = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, locale: isAr ? "ar" : "en" }),
      });
      code = res.status;
    } catch {}

    if (code === 200) {
      setStatus("done");
      return;
    }
    setStatus("idle");
    setError(
      code === 429 ? rateLimitMessage(locale)
      : code === 422 ? (isAr ? "البريد الإلكتروني غير صحيح. راجعه وحاول مرة أخرى." : "This email address is not valid. Check it and try again.")
      : (isAr ? "لم يتم التسجيل. حاول مرة أخرى بعد قليل." : "We could not sign you up. Please try again in a moment."),
    );
  };

  return (
    <section className="bg-bg-primary py-10 md:py-14">
      <div className="container-px mx-auto">
        <div className={cn("overflow-hidden rounded-3xl px-8 py-12 text-center md:px-12 md:py-16", s.card)}>
          <h2
            className={s.heading}
            style={{ fontSize: "clamp(1.75rem, 3.5vw, 2.5rem)", fontWeight: 800, letterSpacing: "-0.02em" }}
          >
            {isAr ? (
              <>احصل على خصم 100 ج.م. على طلبك الأول.</>
            ) : (
              <>Get 100 EGP off your first order.</>
            )}
          </h2>
          <p className={cn("mx-auto mt-2 max-w-md text-sm", s.sub)}>
            {isAr
              ? "على الطلبات بقيمة 1,000 ج.م. أو أكثر، عند الاشتراك في رسائلنا."
              : "On orders of 1,000 EGP or more, when you sign up for emails."}
          </p>

          {/* Email form — the field is white with Graphite text on every background. */}
          {status === "done" ? (
            <p role="status" className={cn("mt-8 flex items-center justify-center gap-2 text-base font-bold", s.heading)}>
              <CheckCircle2 className="h-5 w-5 flex-shrink-0" aria-hidden />
              {isAr ? "تم تسجيل بريدك الإلكتروني. شكراً لاشتراكك." : "Your email is saved. Thanks for signing up."}
            </p>
          ) : (
            <form onSubmit={subscribe} className="mx-auto mt-8 flex max-w-lg gap-2">
              <div className="relative min-w-0 flex-1">
                <input
                  type="email"
                  required
                  maxLength={200}
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  aria-describedby={error ? "newsletter-error" : undefined}
                  aria-label={isAr ? "البريد الإلكتروني" : "Email"}
                  placeholder={isAr ? "البريد الإلكتروني" : "Email"}
                  className={cn(
                    "w-full rounded-xl border bg-white py-3.5 pe-12 ps-5 text-base text-text-primary placeholder:text-text-muted md:text-sm",
                    s.input,
                    focus,
                  )}
                />
                <Mail
                  className="pointer-events-none absolute end-4 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted"
                  strokeWidth={1.5}
                  aria-hidden
                />
              </div>
              <button
                type="submit"
                disabled={status === "sending"}
                className={cn("inline-flex items-center gap-2 rounded-xl px-6 py-3.5 text-sm font-bold transition-colors duration-150", s.button, focus)}
              >
                {status === "sending" && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
                {isAr ? "اشترك" : "Sign up"}
              </button>
            </form>
          )}
          {error && (
            <p id="newsletter-error" role="alert" className={cn("mx-auto mt-3 max-w-lg text-sm font-semibold", s.heading)}>
              {error}
            </p>
          )}

          {/* Learn more toggle */}
          <button
            type="button"
            onClick={() => setExpanded(!expanded)}
            aria-expanded={expanded}
            className={cn("mt-5 inline-flex items-center gap-1 rounded-md text-sm transition-colors", s.more, focus)}
          >
            <ChevronDown
              className={`h-4 w-4 transition-transform ${expanded ? "rotate-180" : ""}`}
              strokeWidth={2}
            />
            {isAr ? "اعرف المزيد" : "Learn more"}
          </button>
          {expanded && (
            <p className={cn("mx-auto mt-3 max-w-lg text-xs leading-relaxed", s.sub)}>
              {isAr
                ? "اشترك في رسائلنا واحصل على خصم 100 ج.م. على أول طلب بقيمة 1,000 ج.م. أو أكثر. يُطبق تلقائياً عند الدفع. يمكنك إلغاء الاشتراك في أي وقت."
                : "Subscribe to our emails and get 100 EGP off your first order of 1,000 EGP or more. Applied automatically at checkout. You can unsubscribe at any time."}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
