import { cn } from "@/lib/utils";

/**
 * The LEVEL X mark drawn as a dot matrix — a 9 × 9 grid of round dots, a few of them
 * "lit" to trace the X: four arms that widen toward the corners, a gap, and the
 * diamond core, as in the logo (components/layout/logo.tsx).
 *
 *   ● ● · · · · · ● ●
 *   ● ● ● · · · ● ● ●
 *   · ● ● · · · ● ● ·
 *   · · · · ◆ · · · ·
 *   · · · ◆ ◆ ◆ · · ·
 *   · · · · ◆ · · · ·
 *   · ● ● · · · ● ● ·
 *   ● ● ● · · · ● ● ●
 *   ● ● · · · · · ● ●
 *
 * Brand rules for the matrix: dots are round on a square grid, each dot 2/3 of the
 * spacing; unlit dots #E8E9EC, lit dots Graphite. A neon dot is allowed only on a
 * Graphite background (`onDark`), and then only the centre one — neon on a light
 * surface has no contrast.
 */

const N = 9;
const C = (N - 1) / 2;

type Dot = "off" | "arm" | "core";

function dotAt(r: number, c: number): Dot {
  const dr = Math.abs(r - C);
  const dc = Math.abs(c - C);
  if (dr + dc <= 1) return "core";
  if (Math.max(dr, dc) === 1) return "off"; // the gap around the core
  if (dr === dc) return "arm";
  if (Math.abs(dr - dc) === 1 && Math.max(dr, dc) >= 3) return "arm";
  return "off";
}

const DOTS = Array.from({ length: N * N }, (_, i) => {
  const r = Math.floor(i / N);
  const c = i % N;
  return { r, c, kind: dotAt(r, c) };
});

export function DotX({ onDark = false, className }: { onDark?: boolean; className?: string }) {
  return (
    <svg
      viewBox={`0 0 ${N} ${N}`}
      className={cn("block", className)}
      aria-hidden
      focusable="false"
    >
      {DOTS.map(({ r, c, kind }) => {
        const centre = r === C && c === C;
        const fill =
          kind === "off"
            ? onDark ? "var(--color-brand-steel)" : "var(--color-bg-card-alt)"
            : onDark
              ? centre ? "var(--color-accent-lime)" : "var(--color-text-inverse)"
              : "var(--color-brand-graphite)";
        // Spacing 1, diameter 2/3 ⇒ radius 1/3.
        return <circle key={`${r}-${c}`} cx={c + 0.5} cy={r + 0.5} r={1 / 3} fill={fill} />;
      })}
    </svg>
  );
}
