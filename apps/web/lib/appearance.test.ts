import { describe, expect, test } from "bun:test";
import {
  DEFAULT_LOGO_VARIANT,
  DEFAULT_THEME_PALETTE,
  LOGO_VARIANTS,
  THEME_PALETTES,
  isLogoVariantId,
  isThemePaletteId,
  parseLogoVariant,
  parseThemePalette,
} from "./appearance";

describe("web appearance catalog & validation", () => {
  test("ships exactly 5 theme palettes and 5 logo variants", () => {
    expect(THEME_PALETTES).toHaveLength(5);
    expect(LOGO_VARIANTS).toHaveLength(5);
  });

  test("validates known theme palette ids and falls back safely", () => {
    for (const palette of THEME_PALETTES) {
      expect(isThemePaletteId(palette.id)).toBe(true);
      expect(parseThemePalette(palette.id)).toBe(palette.id);
    }
    expect(isThemePaletteId("unknown")).toBe(false);
    expect(isThemePaletteId(null)).toBe(false);
    expect(parseThemePalette("unknown")).toBe(DEFAULT_THEME_PALETTE);
    expect(parseThemePalette(undefined)).toBe(DEFAULT_THEME_PALETTE);
  });

  test("validates known logo variant ids and falls back safely", () => {
    for (const variant of LOGO_VARIANTS) {
      expect(isLogoVariantId(variant.id)).toBe(true);
      expect(parseLogoVariant(variant.id)).toBe(variant.id);
    }
    expect(isLogoVariantId("invalid")).toBe(false);
    expect(parseLogoVariant("invalid")).toBe(DEFAULT_LOGO_VARIANT);
    expect(parseLogoVariant(42)).toBe(DEFAULT_LOGO_VARIANT);
  });
});
