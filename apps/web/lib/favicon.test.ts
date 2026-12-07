import { describe, expect, test } from "bun:test";
import { LOGO_VARIANTS, THEME_PALETTES } from "./appearance";
import { buildFaviconDataUri, buildFaviconSvg } from "./favicon";

describe("web dynamic favicon generator", () => {
  test("produces valid standalone SVGs without CSS variables for all 25 logo × theme combinations", () => {
    for (const logo of LOGO_VARIANTS) {
      for (const palette of THEME_PALETTES) {
        const svg = buildFaviconSvg(logo.id, palette.id);
        expect(svg.startsWith("<svg ")).toBe(true);
        expect(svg.endsWith("</svg>")).toBe(true);
        expect(svg).not.toContain("var(--");
      }
    }
  });

  test("varies output when either logo or theme palette changes", () => {
    const defaultUri = buildFaviconDataUri("bahi-mark", "bahi-terracotta");
    const diffLogoUri = buildFaviconDataUri("rupee-seal", "bahi-terracotta");
    const diffThemeUri = buildFaviconDataUri("bahi-mark", "midnight-ink");

    expect(defaultUri.startsWith("data:image/svg+xml,")).toBe(true);
    expect(diffLogoUri).not.toBe(defaultUri);
    expect(diffThemeUri).not.toBe(defaultUri);
  });
});
