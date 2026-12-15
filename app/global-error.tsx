"use client";

/**
 * Last-resort boundary. Replaces the whole document, so it must render its own
 * <html>/<body> and may not rely on anything from app/[locale]/layout.tsx — this is
 * exactly the boundary that catches a failure *in* that layout.
 *
 * Deliberately dependency-free: no next-intl, no shared UI, no fonts. An error page
 * that throws leaves the user on Next's unstyled English fallback, which is the failure
 * this file exists to prevent. Locale is read from the URL rather than from a provider
 * for the same reason. Prefer app/[locale]/error.tsx for anything routine.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const isArabic =
    typeof window !== "undefined" && window.location.pathname.startsWith("/ar");

  const copy = isArabic
    ? {
        title: "حدث خطأ غير متوقع",
        body: "معلش، حصلت مشكلة عندنا. جرّب تاني، ولو استمرت كلّمنا.",
        retry: "حاول مرة أخرى",
        home: "العودة للرئيسية",
        ref: "رقم الخطأ",
      }
    : {
        title: "Something went wrong",
        body: "Sorry — that is on us. Try again, and contact us if it keeps happening.",
        retry: "Try again",
        home: "Back to home",
        ref: "Reference",
      };

  return (
    <html lang={isArabic ? "ar" : "en"} dir={isArabic ? "rtl" : "ltr"}>
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#fff",
          color: "#121416",
          fontFamily:
            "system-ui, -apple-system, 'Segoe UI', Tahoma, Arial, sans-serif",
          padding: "1.5rem",
        }}
      >
        <div style={{ maxWidth: "26rem", textAlign: "center" }}>
          {/* The logo, inline: this page replaces the root layout, so neither the
              Logo component's CSS classes nor the fonts are guaranteed to load.
              Same geometry as components/layout/logo.tsx. */}
          <p dir="ltr" style={{ fontSize: "2rem", margin: 0, lineHeight: 1 }}>
            <svg viewBox="0 0 1700 355" role="img" aria-label="LEVEL X" style={{ height: "1.3em", width: "auto", display: "block" }}>
              <path d="M0 0 L98 0 L195 103 L145 155 Z" fill="#121416" />
              <path d="M432 0 L334 0 L237 103 L287 155 Z" fill="#121416" />
              <path d="M0 355 L98 355 L195 252 L145 200 Z" fill="#121416" />
              <path d="M432 355 L334 355 L237 252 L287 200 Z" fill="#121416" />
              <path d="M216 127 L264 177.5 L216 228 L168 177.5 Z" fill="#C1F11D" />
              <g transform="translate(544 82)" fill="#121416">
                <path d="M0 0 L42 0 L42 157 L139 157 L139 191 L0 191 Z" />
                <path d="M174 0 L313 0 L313 35 L216 35 L216 76 L307 76 L307 110 L216 110 L216 156 L316 156 L316 191 L174 191 Z" />
                <path d="M338 0 L384 0 L434.5 153 L485 0 L531 0 L459.5 191 L409.5 191 Z" />
                <path d="M560 0 L699 0 L699 35 L602 35 L602 76 L693 76 L693 110 L602 110 L602 156 L702 156 L702 191 L560 191 Z" />
                <path d="M743 0 L785 0 L785 157 L882 157 L882 191 L743 191 Z" />
                <path d="M973 0 L1021.5 0 L1063 64 L1104.5 0 L1153 0 L1089 94.5 L1155 191 L1106.5 191 L1063 125 L1019.5 191 L971 191 L1037 94.5 Z" />
              </g>
            </svg>
          </p>
          <h1 style={{ fontSize: "1.25rem", fontWeight: 700, marginTop: "1.5rem" }}>
            {copy.title}
          </h1>
          <p style={{ fontSize: "0.875rem", color: "#4A4E58", marginTop: "0.5rem" }}>
            {copy.body}
          </p>

          <div
            style={{
              marginTop: "1.75rem",
              display: "flex",
              gap: "0.75rem",
              justifyContent: "center",
              flexWrap: "wrap",
            }}
          >
            <button
              onClick={reset}
              style={{
                background: "#121416",
                color: "#fff",
                border: "none",
                borderRadius: "999px",
                padding: "0.75rem 1.5rem",
                fontSize: "0.875rem",
                fontWeight: 700,
                cursor: "pointer",
                minHeight: "44px",
              }}
            >
              {copy.retry}
            </button>
            <a
              href={isArabic ? "/ar" : "/en"}
              style={{
                border: "1px solid #E8E9EC",
                borderRadius: "999px",
                padding: "0.75rem 1.5rem",
                fontSize: "0.875rem",
                fontWeight: 700,
                color: "#121416",
                textDecoration: "none",
                display: "inline-flex",
                alignItems: "center",
                minHeight: "44px",
              }}
            >
              {copy.home}
            </a>
          </div>

          {/* Support can map this back to the server log without the user reading a stack. */}
          {error.digest && (
            <p style={{ fontSize: "0.6875rem", color: "#4A4E58", marginTop: "1.5rem" }}>
              {copy.ref}: <span style={{ fontFamily: "monospace" }}>{error.digest}</span>
            </p>
          )}
        </div>
      </body>
    </html>
  );
}
