/**
 * Generates static 1024x1024 PNG launcher icons (full-bleed legacy/iOS icon +
 * Android adaptive foreground & background layers) for the 4 alternate
 * Ledger-X logo variants. The default `bahi-mark` variant uses the base
 * `apps/app/assets/{icon,adaptive-icon,adaptive-icon-background}.png` assets.
 *
 * Run with: `bun run apps/app/scripts/generate-app-icons.ts`
 */
import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { MOBILE_THEMES, type LogoVariantId } from "../lib/theme";

const SIZE = 1024;
const OUT_DIR = path.resolve(import.meta.dir, "../assets/app-icons");

// Default palette (Bahi Terracotta) used for static launcher icon assets.
const c = MOBILE_THEMES[0].colors;

interface IconLayers {
  /** Full-bleed 64x64 background SVG content (no outer rounded rect). */
  backgroundSvg: string;
  /** Foreground artwork in the original 64x64 BrandLogo coordinate space (excluding the outer card rect). */
  foregroundInner: string;
  /** Optional <defs> needed by foregroundInner. */
  foregroundDefs?: string;
  /** Fallback hex color for Android adaptiveIcon backgroundColor. */
  backgroundColor: string;
}

const ALTERNATE_ICONS: Record<
  Exclude<LogoVariantId, "bahi-mark">,
  IconLayers
> = {
  "tally-cross": {
    backgroundColor: c.surface,
    backgroundSvg: `<rect width="64" height="64" fill="${c.surface}"/>`,
    foregroundDefs: `
      <linearGradient id="tc-ac" x1="28" y1="16" x2="50" y2="48" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="${c.brandText}"/>
        <stop offset="100%" stop-color="${c.brand}"/>
      </linearGradient>
    `,
    foregroundInner: `
      <path d="M16 16H23V41H44V48H16V16Z" fill="${c.ink}"/>
      <path d="M30 16L49 38L43.5 42.5L24.5 20.5L30 16Z" fill="url(#tc-ac)"/>
      <path d="M49 20.5L32.5 39.5L27 35L43.5 16L49 20.5Z" fill="${c.positive}"/>
    `,
  },
  "rupee-seal": {
    backgroundColor: c.brandFill,
    backgroundSvg: `
      <defs>
        <linearGradient id="rs-bg" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="${c.brandFill}"/>
          <stop offset="100%" stop-color="${c.brandDeep}"/>
        </linearGradient>
      </defs>
      <rect width="64" height="64" fill="url(#rs-bg)"/>
    `,
    foregroundInner: `
      <rect x="9.5" y="9.5" width="45" height="45" rx="11" stroke="${c.brandSoft}" stroke-opacity="0.5" stroke-width="1.75" fill="none"/>
      <path d="M19 20H45" stroke="${c.white}" stroke-width="3.75" stroke-linecap="round"/>
      <path d="M19 27.5H40" stroke="${c.brandSoft}" stroke-width="3.25" stroke-linecap="round"/>
      <path d="M23 20V44H32" stroke="${c.white}" stroke-width="3.75" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M32 33L44 45" stroke="${c.white}" stroke-width="3.75" stroke-linecap="round"/>
      <path d="M44 33L32 45" stroke="${c.brandSoft}" stroke-width="3.75" stroke-linecap="round"/>
    `,
  },
  "flow-balance": {
    backgroundColor: c.surface,
    backgroundSvg: `<rect width="64" height="64" fill="${c.surface}"/>`,
    foregroundDefs: `
      <linearGradient id="fb-up" x1="16" y1="44" x2="48" y2="16" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="${c.brand}"/>
        <stop offset="100%" stop-color="${c.brandText}"/>
      </linearGradient>
    `,
    foregroundInner: `
      <path d="M18 19L45 46" stroke="${c.ink}" stroke-opacity="0.92" stroke-width="5.5" stroke-linecap="round"/>
      <circle cx="32" cy="32" r="5.5" fill="${c.surface}"/>
      <path d="M18 46L45 19" stroke="url(#fb-up)" stroke-width="5.5" stroke-linecap="round"/>
      <path d="M35.5 18H46V28.5" stroke="${c.brandText}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M16 51H48" stroke="${c.positive}" stroke-width="3" stroke-linecap="round"/>
    `,
  },
  "khatabook-grid": {
    backgroundColor: c.brandFill,
    backgroundSvg: `<rect width="64" height="64" fill="${c.brandFill}"/>`,
    foregroundInner: `
      <rect x="13" y="16" width="14" height="4.5" rx="2.25" fill="${c.white}" fill-opacity="0.95"/>
      <rect x="13" y="25.5" width="11" height="4.5" rx="2.25" fill="${c.brandSoft}" fill-opacity="0.72"/>
      <rect x="13" y="35" width="14" height="4.5" rx="2.25" fill="${c.brandSoft}" fill-opacity="0.72"/>
      <rect x="13" y="44.5" width="38" height="3.5" rx="1.75" fill="${c.white}" fill-opacity="0.95"/>
      <rect x="30.5" y="15" width="2" height="26" rx="1" fill="${c.brandSoft}" fill-opacity="0.35"/>
      <path d="M36.5 17.5L50 38.5" stroke="${c.white}" stroke-width="4.5" stroke-linecap="round"/>
      <path d="M50 17.5L36.5 38.5" stroke="${c.white}" stroke-width="4.5" stroke-linecap="round"/>
    `,
  },
};

function wrapSvg(body: string): Buffer {
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 64 64" fill="none">${body}</svg>`,
  );
}

/**
 * Scales the 64x64 inner artwork around the center (32, 32).
 * - Legacy/iOS icon uses scale 1.08 so the glyph fills the icon nicely.
 * - Android adaptive foreground uses scale 0.68 so the entire mark stays safely
 *   inside the 66dp/108dp adaptive mask safe zone without clipping on circles/squircles.
 */
function scaledForeground(
  inner: string,
  defs: string | undefined,
  scale: number,
): string {
  const offset = 32 * (1 - scale);
  return `${defs ? `<defs>${defs}</defs>` : ""}<g transform="translate(${offset.toFixed(2)} ${offset.toFixed(2)}) scale(${scale})">${inner}</g>`;
}

async function renderPng(svg: Buffer, outPath: string): Promise<void> {
  await sharp(svg)
    .resize(SIZE, SIZE)
    .png({ compressionLevel: 9 })
    .toFile(outPath);
}

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });

  for (const [id, layers] of Object.entries(ALTERNATE_ICONS)) {
    const legacySvg = wrapSvg(
      `${layers.backgroundSvg}${scaledForeground(layers.foregroundInner, layers.foregroundDefs, 1.08)}`,
    );
    const adaptiveFgSvg = wrapSvg(
      scaledForeground(layers.foregroundInner, layers.foregroundDefs, 0.68),
    );
    const adaptiveBgSvg = wrapSvg(layers.backgroundSvg);

    await Promise.all([
      renderPng(legacySvg, path.join(OUT_DIR, `${id}-icon.png`)),
      renderPng(adaptiveFgSvg, path.join(OUT_DIR, `${id}-foreground.png`)),
      renderPng(adaptiveBgSvg, path.join(OUT_DIR, `${id}-background.png`)),
    ]);

    console.log(`Generated ${id} icon assets`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
