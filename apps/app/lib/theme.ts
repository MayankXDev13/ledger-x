/**
 * Runtime design tokens & user-selectable theme palettes.
 *
 * This is the single source for every value that cannot take a className
 * (Ionicons, ActivityIndicator, Switch, RefreshControl, inline StyleSheet
 * entries) and the reference for values that can. Keep the default values in
 * sync with `tailwind.config.js`, `global.css`, and `docs/mobile-visual-system.md`.
 */

export const colors = {
  /* Surfaces */
  bg: "#0A0A0A",
  surface: "#171717",
  surfaceRaised: "#262626",
  line: "#262626",

  /* Text */
  ink: "#FAFAFA",
  inkMuted: "#A3A3A3",
  inkFaint: "#737373",
  white: "#FFFFFF",

  /* Brand — orange is the default chromatic brand hue */
  brand: "#EA580C",
  brandFill: "#C2410C",
  brandDeep: "#9A3412",
  brandText: "#FB923C",
  brandSoft: "#FFEDD5",

  /* Semantic */
  positive: "#34D399",
  danger: "#E11D48",
  dangerText: "#FB7185",

  /* Aging buckets — one map for the strip, the legend and every indicator */
  aging0to30: "#737373",
  aging31to60: "#FB7185",
  aging60plus: "#E11D48",
} as const;

export type ThemeColors = {
  [K in keyof typeof colors]: string;
};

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

export const THEME_PALETTE_STORAGE_KEY = "@ledgerx:theme-palette";
export const LOGO_VARIANT_STORAGE_KEY = "@ledgerx:logo-variant";

export interface MobileThemePreset {
  id: ThemePaletteId;
  name: string;
  tagline: string;
  badge: string;
  colors: ThemeColors;
}

export interface MobileLogoVariant {
  id: LogoVariantId;
  name: string;
  tagline: string;
  badge: string;
}

export const MOBILE_THEMES: readonly MobileThemePreset[] = [
  {
    id: "bahi-terracotta",
    name: "Bahi Terracotta",
    tagline: "Warm Indian khata terracotta on charred OLED stone.",
    badge: "Default",
    colors: {
      bg: "#0C0A09",
      surface: "#181412",
      surfaceRaised: "#26211E",
      line: "#2C2623",
      ink: "#FAF8F5",
      inkMuted: "#A8A29E",
      inkFaint: "#78716C",
      white: "#FFFFFF",
      brand: "#EA580C",
      brandFill: "#C2410C",
      brandDeep: "#9A3412",
      brandText: "#FB923C",
      brandSoft: "#FFEDD5",
      positive: "#34D399",
      danger: "#E11D48",
      dangerText: "#FB7185",
      aging0to30: "#78716C",
      aging31to60: "#FB7185",
      aging60plus: "#E11D48",
    },
  },
  {
    id: "sindoor-ledger",
    name: "Sindoor Ledger",
    tagline: "Classic crimson bahi-khata with amber overdue alerts.",
    badge: "Classic",
    colors: {
      bg: "#0B0909",
      surface: "#171212",
      surfaceRaised: "#261D1D",
      line: "#2E2323",
      ink: "#FDFBF7",
      inkMuted: "#B0A0A0",
      inkFaint: "#7D6E6E",
      white: "#FFFFFF",
      brand: "#DC2626",
      brandFill: "#B91C1C",
      brandDeep: "#7F1D1D",
      brandText: "#F87171",
      brandSoft: "#FEE2E2",
      positive: "#34D399",
      danger: "#D97706",
      dangerText: "#FBBF24",
      aging0to30: "#7D6E6E",
      aging31to60: "#FBBF24",
      aging60plus: "#D97706",
    },
  },
  {
    id: "kisan-brass",
    name: "Kisan Brass",
    tagline: "Sunlit ochre-gold brass weights on deep espresso charcoal.",
    badge: "Daylight",
    colors: {
      bg: "#0D0C0A",
      surface: "#1A1815",
      surfaceRaised: "#26231E",
      line: "#2E2A22",
      ink: "#FAF8F2",
      inkMuted: "#ACA699",
      inkFaint: "#787266",
      white: "#FFFFFF",
      brand: "#D97706",
      brandFill: "#9A5B00",
      brandDeep: "#713F12",
      brandText: "#F59E0B",
      brandSoft: "#FEF3C7",
      positive: "#34D399",
      danger: "#E11D48",
      dangerText: "#FB7185",
      aging0to30: "#787266",
      aging31to60: "#FB7185",
      aging60plus: "#E11D48",
    },
  },
  {
    id: "chai-slate",
    name: "Chai & Slate",
    tagline: "Low-fatigue deep pine-slate with leaf-green payments.",
    badge: "Calm",
    colors: {
      bg: "#090C0D",
      surface: "#13191B",
      surfaceRaised: "#1D2629",
      line: "#243033",
      ink: "#F3F7F7",
      inkMuted: "#99AEB0",
      inkFaint: "#677D80",
      white: "#FFFFFF",
      brand: "#14B8A6",
      brandFill: "#0F5E63",
      brandDeep: "#0B4145",
      brandText: "#5EEAD4",
      brandSoft: "#CCFBF1",
      positive: "#4ADE80",
      danger: "#E11D48",
      dangerText: "#FB7185",
      aging0to30: "#677D80",
      aging31to60: "#FB7185",
      aging60plus: "#E11D48",
    },
  },
  {
    id: "midnight-ink",
    name: "Midnight Ink",
    tagline: "Crisp fountain-pen cobalt for high-glare counter displays.",
    badge: "Crisp",
    colors: {
      bg: "#090B10",
      surface: "#121621",
      surfaceRaised: "#1C2233",
      line: "#232B40",
      ink: "#F8FAFC",
      inkMuted: "#94A3B8",
      inkFaint: "#64748B",
      white: "#FFFFFF",
      brand: "#3B82F6",
      brandFill: "#1D4ED8",
      brandDeep: "#1E3A8A",
      brandText: "#60A5FA",
      brandSoft: "#DBEAFE",
      positive: "#34D399",
      danger: "#E11D48",
      dangerText: "#FB7185",
      aging0to30: "#64748B",
      aging31to60: "#FB7185",
      aging60plus: "#E11D48",
    },
  },
] as const;

export const LOGO_VARIANTS: readonly MobileLogoVariant[] = [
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

const THEME_BY_ID = new Map<ThemePaletteId, MobileThemePreset>(
  MOBILE_THEMES.map((preset) => [preset.id, preset]),
);
const LOGO_SET = new Set<string>(LOGO_VARIANTS.map((variant) => variant.id));

export function isThemePaletteId(value: unknown): value is ThemePaletteId {
  return typeof value === "string" && THEME_BY_ID.has(value as ThemePaletteId);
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

export function getThemeColors(id: ThemePaletteId): ThemeColors {
  return (THEME_BY_ID.get(id) ?? MOBILE_THEMES[0]).colors;
}

/** Converts `#RRGGBB` to space-separated RGB triplets for Tailwind/NativeWind vars. */
export function hexToRgbTriplet(hex: string): string {
  const clean = hex.replace("#", "").trim();
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `${r} ${g} ${b}`;
}

export function getThemeCssVarMap(id: ThemePaletteId): Record<string, string> {
  const palette = getThemeColors(id);
  return {
    "--lx-bg": hexToRgbTriplet(palette.bg),
    "--lx-surface": hexToRgbTriplet(palette.surface),
    "--lx-surface-raised": hexToRgbTriplet(palette.surfaceRaised),
    "--lx-line": hexToRgbTriplet(palette.line),
    "--lx-ink": hexToRgbTriplet(palette.ink),
    "--lx-ink-muted": hexToRgbTriplet(palette.inkMuted),
    "--lx-positive": hexToRgbTriplet(palette.positive),
    "--lx-danger": hexToRgbTriplet(palette.danger),
    "--lx-danger-text": hexToRgbTriplet(palette.dangerText),
    "--lx-aging-0": hexToRgbTriplet(palette.aging0to30),
    "--lx-aging-1": hexToRgbTriplet(palette.aging31to60),
    "--lx-aging-2": hexToRgbTriplet(palette.aging60plus),
    "--lx-brand-primary": hexToRgbTriplet(palette.brand),
    "--lx-brand-primary-fill": hexToRgbTriplet(palette.brandFill),
    "--lx-brand-primary-text": hexToRgbTriplet(palette.brandText),
    "--lx-brand-soft": hexToRgbTriplet(palette.brandSoft),
  };
}

/** Spacing rhythm from the visual system contract. */
export const spacing = {
  gutter: 20,
  section: 28,
  cardPadding: 16,
  rowMinHeight: 64,
  touchTarget: 44,
  controlGap: 8,
} as const;

/** Radius scale from the visual system contract. */
export const radius = {
  card: 16,
  control: 12,
  chip: 999,
} as const;

/** Type scale: [size, lineHeight]. */
export const typeScale = {
  hero: [34, 38],
  title: [24, 30],
  section: [16, 22],
  body: [15, 22],
  meta: [13, 18],
  ledgerLabel: [11, 14],
} as const;

/** Screen background colour, for props that need a raw value. */
export const screenBackground = colors.bg;
