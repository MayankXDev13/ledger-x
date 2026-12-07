export type ThemePaletteId =
  | "bahi-terracotta"
  | "sindoor-ledger"
  | "kisan-brass"
  | "chai-slate"
  | "midnight-ink";

export type LogoVariantId =
  | "bahi-mark"
  | "tally-cross"
  | "rupee-seal"
  | "flow-balance"
  | "khatabook-grid";

export const DEFAULT_THEME_PALETTE: ThemePaletteId = "bahi-terracotta";
export const DEFAULT_LOGO_VARIANT: LogoVariantId = "bahi-mark";

export const THEME_PALETTE_STORAGE_KEY = "ledgerx:theme-palette";
export const LOGO_VARIANT_STORAGE_KEY = "ledgerx:logo-variant";

export interface ThemePaletteMeta {
  id: ThemePaletteId;
  name: string;
  tagline: string;
  badge: string;
  swatches: {
    primary: string;
    brandText: string;
    positive: string;
    overdue: string;
    darkBg: string;
    lightBg: string;
  };
}

export interface LogoVariantMeta {
  id: LogoVariantId;
  name: string;
  tagline: string;
  badge: string;
}

export const THEME_PALETTES: readonly ThemePaletteMeta[] = [
  {
    id: "bahi-terracotta",
    name: "Bahi Terracotta",
    tagline: "Warm khata terracotta on charred stone dark & warm parchment light.",
    badge: "Default",
    swatches: {
      primary: "#C2410C",
      brandText: "#FB923C",
      positive: "#34D399",
      overdue: "#FB7185",
      darkBg: "#0C0A09",
      lightBg: "#FAF8F5",
    },
  },
  {
    id: "sindoor-ledger",
    name: "Sindoor Ledger",
    tagline: "Traditional cloth-bound crimson khata with amber overdue alerts.",
    badge: "Classic",
    swatches: {
      primary: "#B91C1C",
      brandText: "#F87171",
      positive: "#34D399",
      overdue: "#FBBF24",
      darkBg: "#0B0909",
      lightBg: "#FDFBF7",
    },
  },
  {
    id: "kisan-brass",
    name: "Kisan Brass",
    tagline: "Warm ochre-gold brass weights & deep espresso charcoal.",
    badge: "Daylight",
    swatches: {
      primary: "#9A5B00",
      brandText: "#F59E0B",
      positive: "#34D399",
      overdue: "#FB7185",
      darkBg: "#0D0C0A",
      lightBg: "#FAF8F2",
    },
  },
  {
    id: "chai-slate",
    name: "Chai & Slate",
    tagline: "Low-fatigue deep pine-slate with bright leaf-green payments.",
    badge: "Calm",
    swatches: {
      primary: "#0F5E63",
      brandText: "#5EEAD4",
      positive: "#4ADE80",
      overdue: "#FB7185",
      darkBg: "#090C0D",
      lightBg: "#F6F8F7",
    },
  },
  {
    id: "midnight-ink",
    name: "Midnight Ink",
    tagline: "High-contrast fountain-pen cobalt on crisp bond paper.",
    badge: "Crisp",
    swatches: {
      primary: "#1D4ED8",
      brandText: "#60A5FA",
      positive: "#34D399",
      overdue: "#FB7185",
      darkBg: "#090B10",
      lightBg: "#F7F9FC",
    },
  },
] as const;

export const LOGO_VARIANTS: readonly LogoVariantMeta[] = [
  {
    id: "bahi-mark",
    name: "Bahi Mark",
    tagline: "Folded khata page corner forming L with a nested X.",
    badge: "Recommended",
  },
  {
    id: "tally-cross",
    name: "Tally Cross",
    tagline: "Precision L column interlocked with dual settlement strokes.",
    badge: "OLED Native",
  },
  {
    id: "rupee-seal",
    name: "Rupee Seal",
    tagline: "Merchant stamp border fusing ₹ double bars with LX.",
    badge: "Print & UPI",
  },
  {
    id: "flow-balance",
    name: "Flow Balance",
    tagline: "Two-way credit & collection ribbons over a settled baseline.",
    badge: "UPI Speed",
  },
  {
    id: "khatabook-grid",
    name: "Khatabook Grid",
    tagline: "Ruled ledger rows paired with a flat monochrome-safe X.",
    badge: "Mono Safe",
  },
] as const;

const THEME_SET = new Set<string>(THEME_PALETTES.map((t) => t.id));
const LOGO_SET = new Set<string>(LOGO_VARIANTS.map((l) => l.id));

export function isThemePaletteId(value: unknown): value is ThemePaletteId {
  return typeof value === "string" && THEME_SET.has(value);
}

export function isLogoVariantId(value: unknown): value is LogoVariantId {
  return typeof value === "string" && LOGO_SET.has(value);
}

export function parseThemePalette(value: unknown): ThemePaletteId {
  return isThemePaletteId(value) ? value : DEFAULT_THEME_PALETTE;
}

export function parseLogoVariant(value: unknown): LogoVariantId {
  return isLogoVariantId(value) ? value : DEFAULT_LOGO_VARIANT;
}

/**
 * Tiny inline script injected in `<head>` to apply the saved palette attribute
 * before first paint so users never see a flash of the default theme.
 */
export const APPEARANCE_BOOT_SCRIPT = `(function(){try{var k=${JSON.stringify(THEME_PALETTE_STORAGE_KEY)};var v=localStorage.getItem(k);var ok=${JSON.stringify(THEME_PALETTES.map((t) => t.id))};if(v&&ok.indexOf(v)!==-1){document.documentElement.dataset.theme=v;}else{document.documentElement.dataset.theme=${JSON.stringify(DEFAULT_THEME_PALETTE)};}}catch(e){}})();`;
