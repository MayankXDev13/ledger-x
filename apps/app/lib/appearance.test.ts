import { describe, expect, it } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import {
  DEFAULT_LOGO_VARIANT,
  DEFAULT_THEME_PALETTE,
  LOGO_VARIANTS,
  MOBILE_THEMES,
  getThemeColors,
  getThemeCssVarMap,
  hexToRgbTriplet,
  isLogoVariantId,
  isThemePaletteId,
  parseLogoVariant,
  parseThemePalette,
} from "./theme";

describe("mobile theme palettes & logo variants", () => {
  it("provides 5 distinct theme palettes and 5 logo variants", () => {
    expect(MOBILE_THEMES).toHaveLength(5);
    expect(LOGO_VARIANTS).toHaveLength(5);
  });

  it("validates palette and logo ids with safe defaults", () => {
    for (const preset of MOBILE_THEMES) {
      expect(isThemePaletteId(preset.id)).toBe(true);
      expect(parseThemePalette(preset.id)).toBe(preset.id);
    }
    expect(isThemePaletteId("nope")).toBe(false);
    expect(parseThemePalette("nope")).toBe(DEFAULT_THEME_PALETTE);

    for (const logo of LOGO_VARIANTS) {
      expect(isLogoVariantId(logo.id)).toBe(true);
      expect(parseLogoVariant(logo.id)).toBe(logo.id);
    }
    expect(isLogoVariantId(null)).toBe(false);
    expect(parseLogoVariant(undefined)).toBe(DEFAULT_LOGO_VARIANT);
  });

  it("converts hex tokens into NativeWind RGB triplets", () => {
    expect(hexToRgbTriplet("#EA580C")).toBe("234 88 12");
    expect(hexToRgbTriplet("#0C0A09")).toBe("12 10 9");

    const map = getThemeCssVarMap("midnight-ink");
    expect(map["--lx-brand-primary-fill"]).toBe("29 78 216");
    expect(map["--lx-bg"]).toBe("9 11 16");
    expect(getThemeColors("chai-slate").brandFill).toBe("#0F5E63");
  });

  it("bundles launcher icon assets for all 5 logo variants", () => {
    const assetsDir = path.resolve(import.meta.dir, "../assets");
    expect(fs.existsSync(path.join(assetsDir, "icon.png"))).toBe(true);
    expect(fs.existsSync(path.join(assetsDir, "adaptive-icon.png"))).toBe(true);
    expect(
      fs.existsSync(path.join(assetsDir, "adaptive-icon-background.png")),
    ).toBe(true);

    for (const variant of LOGO_VARIANTS) {
      if (variant.id === DEFAULT_LOGO_VARIANT) continue;
      for (const suffix of ["icon", "foreground", "background"]) {
        const assetPath = path.join(
          assetsDir,
          "app-icons",
          `${variant.id}-${suffix}.png`,
        );
        expect(fs.existsSync(assetPath)).toBe(true);
      }
    }
  });
});
