/**
 * Variant colour names → swatch + Arabic label, for the PDP colour selector.
 *
 * `variants.attributes.color` is free text written by the catalog pipeline in
 * English ("Black", "White", "Space Gray"). Matching is case- and space-insensitive.
 * An unknown name still renders as a selectable pill, just without a swatch dot,
 * and shows the raw name in both languages.
 */
const COLORS: Record<string, { hex: string; ar: string }> = {
  black:      { hex: "#111315", ar: "أسود" },
  white:      { hex: "#FFFFFF", ar: "أبيض" },
  silver:     { hex: "#C9CCD1", ar: "فضي" },
  gray:       { hex: "#8A8F98", ar: "رمادي" },
  grey:       { hex: "#8A8F98", ar: "رمادي" },
  spacegray:  { hex: "#5B5E63", ar: "رمادي داكن" },
  spacegrey:  { hex: "#5B5E63", ar: "رمادي داكن" },
  graphite:   { hex: "#41444A", ar: "جرافيت" },
  blue:       { hex: "#2D5BD7", ar: "أزرق" },
  navy:       { hex: "#1F2A44", ar: "كحلي" },
  red:        { hex: "#D33A2C", ar: "أحمر" },
  green:      { hex: "#2E8B57", ar: "أخضر" },
  pink:       { hex: "#F4B6C2", ar: "وردي" },
  purple:     { hex: "#7D5BA6", ar: "بنفسجي" },
  gold:       { hex: "#D4AF6A", ar: "ذهبي" },
  yellow:     { hex: "#F2C94C", ar: "أصفر" },
  orange:     { hex: "#F2994A", ar: "برتقالي" },
  beige:      { hex: "#E8DCC4", ar: "بيج" },
  brown:      { hex: "#7B5236", ar: "بني" },
};

export interface ColorInfo {
  /** Swatch colour, or undefined for a name we don't recognise. */
  hex?:  string;
  label: string;
}

export function describeColor(name: string, locale: string): ColorInfo {
  const known = COLORS[name.toLowerCase().replace(/[\s_-]+/g, "")];
  return {
    hex:   known?.hex,
    label: locale === "ar" && known ? known.ar : name,
  };
}
