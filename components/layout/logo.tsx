import { cn } from "@/lib/utils";

type LogoTone = "light" | "dark" | "lime";

interface LogoProps {
  /**
   * The surface the logo sits on — picks the brand's own colour version:
   * · "light" (white or grey, the default): Graphite arms + neon core + Graphite wordmark
   * · "dark"  (Graphite surface):           white arms + neon core + white wordmark
   * · "lime"  (neon surface):               Graphite arms + WHITE core + Graphite wordmark
   *   (a neon core would vanish into a neon ground)
   */
  tone?: LogoTone;
  /** Hide the "LEVEL X" wordmark and show the X symbol alone. */
  markOnly?: boolean;
  className?: string;
}

/* Master vector artwork (LEVEL X brand files, 2026-12-14). The wordmark is drawn as
   paths, not set in a font, so it is the same on every page and in every language.

   Symbol, viewBox 0 0 432 355: four arms cut at 45° around a square-on-point core. */
const ARMS = [
  "M0 0 L98 0 L195 103 L145 155 Z",
  "M432 0 L334 0 L237 103 L287 155 Z",
  "M0 355 L98 355 L195 252 L145 200 Z",
  "M432 355 L334 355 L237 252 L287 200 Z",
];
const CORE = "M216 127 L264 177.5 L216 228 L168 177.5 Z";

/* Wordmark, viewBox 0 0 1156 191: L, E, V, E, L, X. */
const WORDMARK = [
  "M0 0 L42 0 L42 157 L139 157 L139 191 L0 191 Z",
  "M174 0 L313 0 L313 35 L216 35 L216 76 L307 76 L307 110 L216 110 L216 156 L316 156 L316 191 L174 191 Z",
  "M338 0 L384 0 L434.5 153 L485 0 L531 0 L459.5 191 L409.5 191 Z",
  "M560 0 L699 0 L699 35 L602 35 L602 76 L693 76 L693 110 L602 110 L602 156 L702 156 L702 191 L560 191 Z",
  "M743 0 L785 0 L785 157 L882 157 L882 191 L743 191 Z",
  "M973 0 L1021.5 0 L1063 64 L1104.5 0 L1153 0 L1089 94.5 L1155 191 L1106.5 191 L1063 125 L1019.5 191 L971 191 L1037 94.5 Z",
];

/**
 * The LEVEL X logo: the X symbol and the "LEVEL X" wordmark as one lockup
 * (viewBox 0 0 1700 355 — symbol at the origin, wordmark moved to 544, 82).
 *
 * Sized by height: the lockup is 1.3em tall, so a text-* class on `className` sets its
 * size as before (the wordmark's letters come out about 0.7em tall). dir="ltr" keeps
 * the symbol on the left on Arabic pages.
 */
export function Logo({ tone = "light", markOnly = false, className }: LogoProps) {
  const ink = tone === "dark" ? "fill-text-inverse" : "fill-brand-graphite";
  const core = tone === "lime" ? "fill-white" : "fill-brand-volt";
  return (
    <span dir="ltr" className={cn("inline-flex items-center leading-none", className)}>
      <svg
        viewBox={markOnly ? "0 0 432 355" : "0 0 1700 355"}
        role="img"
        aria-label="LEVEL X"
        className="block h-[1.3em] w-auto shrink-0"
      >
        {ARMS.map((d) => (
          <path key={d} d={d} className={ink} />
        ))}
        <path d={CORE} className={core} />
        {!markOnly && (
          <g transform="translate(544 82)" className={ink}>
            {WORDMARK.map((d) => (
              <path key={d} d={d} />
            ))}
          </g>
        )}
      </svg>
    </span>
  );
}
