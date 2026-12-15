import {
  Smartphone, Laptop, Tablet, Gamepad2, Watch, Headphones, Camera,
  Home, Package, Plane, Car, Cable, BatteryCharging, Speaker, Monitor,
  Keyboard, Mouse, Tv, Lightbulb, Wifi, Cpu, ShoppingBag,
  type LucideIcon,
} from "lucide-react";

/**
 * Icons an admin can choose per category in the dashboard. The DB stores the
 * key as plain text, so anything unrecognised falls back to ShoppingBag.
 */
export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  Smartphone, Laptop, Tablet, Gamepad2, Watch, Headphones, Camera,
  Home, Package, Plane, Car, Cable, BatteryCharging, Speaker, Monitor,
  Keyboard, Mouse, Tv, Lightbulb, Wifi, Cpu, ShoppingBag,
};

export const CATEGORY_ICON_NAMES = Object.keys(CATEGORY_ICONS);

export function resolveIcon(name: string | null | undefined): LucideIcon {
  return (name && CATEGORY_ICONS[name]) || ShoppingBag;
}

// Per-category colours (`categories.color_key` and the --color-cat-* tokens) were
// removed 2026-12-14: categories are neutral — light grey tiles, Graphite text and
// icons. The DB column stays; nothing reads it.
