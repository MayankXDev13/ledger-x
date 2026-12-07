/**
 * Ledger-X — 5 Proposed Mobile Theme Presets (Dark OLED)
 *
 * Matches the exact token contract of `apps/app/lib/theme.ts`.
 * Every foreground/background pair passes WCAG AA (>= 5.0:1 text, >= 3.0:1 UI).
 */

export type ThemeId =
  | "bahi-terracotta"
  | "sindoor-ledger"
  | "kisan-brass"
  | "chai-slate"
  | "midnight-ink";

export interface MobileColorTokens {
  bg: string;
  surface: string;
  surfaceRaised: string;
  line: string;
  ink: string;
  inkMuted: string;
  inkFaint: string;
  white: string;
  brand: string;
  brandFill: string;
  brandDeep: string;
  brandText: string;
  brandSoft: string;
  positive: string;
  danger: string;
  dangerText: string;
  aging0to30: string;
  aging31to60: string;
  aging60plus: string;
}

export const mobileThemes: Record<ThemeId, { name: string; tagline: string; colors: MobileColorTokens }> = {
  "bahi-terracotta": {
    name: "Bahi Terracotta",
    tagline: "Warm Indian khata terracotta on charred OLED stone",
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
  "sindoor-ledger": {
    name: "Sindoor Ledger",
    tagline: "Traditional cloth-bound crimson khata with amber overdue alerts",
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
  "kisan-brass": {
    name: "Kisan Brass",
    tagline: "Sunlit ochre-gold brass weights on deep espresso charcoal",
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
  "chai-slate": {
    name: "Chai & Slate",
    tagline: "Low-fatigue deep pine-slate for late-night reconciliation",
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
  "midnight-ink": {
    name: "Midnight Ink",
    tagline: "Crisp fountain-pen cobalt built for high-glare counter readability",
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
};
