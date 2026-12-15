import { Link } from "@/i18n/navigation";
import { isRenderableImage } from "@/lib/images";
import { BRAND_LOGO_SIZES, LOGO_ZOOM, type BrandLogoSize, type BrandTile } from "@/lib/brand-logos";
import type { BrandOverride } from "@/lib/store-config";

/* شعار Apple يعتمد اعتيادياً على الحرف الخاص  في الخصائص الحصرية لأنظمة Apple
   فقط (SF Pro/Helvetica Neue) — يظهر مربّعاً فارغاً على أي نظام آخر. SVG صريح
   بديل يعمل على كل الأنظمة. */
function AppleLogo({ px }: { px: number }) {
  return (
    <svg viewBox="0 0 24 24" width={px} height={px} fill="currentColor" aria-hidden>
      <path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.673-.546 9.103 1.507 12.09 1.003 1.48 2.203 3.135 3.79 3.135 1.578-.006 2.045-1.083 3.878-1.086 1.833-.003 2.28 1.086 3.878 1.086 1.596 0 2.756-1.523 3.786-3.02.762-1.11 1.351-2.301 1.751-3.541-2.05-.83-3.328-2.716-3.34-4.94-.014-1.977 1.157-3.63 2.973-4.442-1.014-1.294-2.531-2.076-4.13-2.096-1.532-.023-2.982 1.05-3.937 1.05zM15.53.5c-.017 1.03-.415 2.03-1.087 2.79-.752.881-1.98 1.579-3.15 1.489-.03-1.083.43-2.106 1.135-2.842C13.202 1.124 14.448.494 15.53.5z" />
    </svg>
  );
}

interface WordmarkStyle {
  text?: string;
  weight?: number;
  size?: number;
  spacing?: number;
  color?: string;
  italic?: boolean;
  /** Per-character fill override, e.g. Google's four-colour wordmark. */
  tspanColors?: string[];
}

/** How a known brand's name is drawn while it has no uploaded logo. Keyed in lower case. */
const WORDMARKS: Record<string, WordmarkStyle> = {
  samsung:  { text: "SAMSUNG", weight: 700, size: 15, spacing: 1.5 },
  sony:     { text: "SONY", weight: 700, size: 19, spacing: 3 },
  google:   { text: "Google", weight: 500, size: 19, tspanColors: ["#4285F4", "#EA4335", "#FBBC05", "#4285F4", "#34A853", "#EA4335"] },
  dell:     { text: "DELL", size: 19, spacing: 1, color: "#007DB8" },
  dyson:    { text: "dyson", size: 18, spacing: 0.5 },
  nintendo: { text: "Nintendo", size: 15, italic: true, color: "#E60012" },
  bose:     { text: "BOSE", size: 18, spacing: 3 },
};

/**
 * Every brand without a picture renders through this one component instead of a hand-tuned
 * <span style>. Each keeps its own weight/case/colour (that's what makes it recognisable),
 * but the *rendering technique* is identical across the row, so the optical size and
 * vertical alignment line up tile to tile.
 */
function Wordmark({
  text = "", px, weight = 800, size = 17, spacing = 0, color = "currentColor", italic = false, tspanColors,
}: WordmarkStyle & { px: number }) {
  // The drawing's width follows the text, so a long name still fits; the floor stops a
  // short one from growing taller than its neighbours.
  const width = Math.max(84, text.length * (size * 0.68 + spacing) + 6);
  return (
    <svg viewBox={`${70 - width / 2} 0 ${width} 40`} width={px} height={(px * 40) / width} className="shrink-0" aria-hidden>
      <text
        x="70"
        y="26"
        textAnchor="middle"
        fontFamily="ui-sans-serif, system-ui, sans-serif"
        fontWeight={weight}
        fontSize={size}
        letterSpacing={spacing}
        fontStyle={italic ? "italic" : "normal"}
        fill={color}
      >
        {tspanColors
          ? [...text].map((ch, i) => <tspan key={i} fill={tspanColors[i] ?? color}>{ch}</tspan>)
          : text}
      </text>
    </svg>
  );
}

/** One logo in its white tile. The Builder shows this same component as the preview. */
export function BrandLogoTile({ brand, size }: { brand: BrandOverride; size: BrandLogoSize }) {
  const { tile, logo } = BRAND_LOGO_SIZES[size];
  const zoom = (brand.logo_scale ?? LOGO_ZOOM.initial) / 100;
  const name = brand.name.trim();
  const key  = name.toLowerCase();

  return (
    <span
      className="flex shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-[var(--color-iron)] bg-white text-ceramic shadow-sm transition-all duration-200 group-hover:border-ceramic group-hover:shadow-md"
      style={{ width: tile, height: tile }}
    >
      {isRenderableImage(brand.logo_url) ? (
        // Zoomed past the tile, the blank space around the logo is what gets cut off.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={brand.logo_url}
          alt=""
          className="max-w-none shrink-0 object-contain"
          style={{ width: logo * zoom, height: logo * zoom }}
        />
      ) : key === "apple" ? (
        <AppleLogo px={logo * 0.65 * zoom} />
      ) : (
        <Wordmark px={(tile - 14) * zoom} {...(WORDMARKS[key] ?? { text: name })} />
      )}
    </span>
  );
}

/** The logos in a row, each opening its brand's products. Phones scroll it sideways; from
    md up it wraps, as a mouse has no easy way to scroll a row sideways. */
export function BrandRow({ brands, size, locale }: { brands: BrandTile[]; size: BrandLogoSize; locale: string }) {
  return (
    <div className="overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      <div className="flex w-max gap-3 md:w-auto md:flex-wrap">
        {brands.map((brand, i) => (
          <Link
            key={`${i}-${brand.name}`}
            href={{ pathname: "/products", query: { brand: brand.filter } }}
            locale={locale as "en" | "ar"}
            aria-label={brand.name}
            className="group flex flex-col items-center gap-2"
          >
            <BrandLogoTile brand={brand} size={size} />
            {/* Optional in the Builder; shown unless it was switched off. */}
            {brand.show_label !== false && (
              <span className="text-center text-[11px] font-medium text-slate">{brand.name}</span>
            )}
          </Link>
        ))}
      </div>
    </div>
  );
}
