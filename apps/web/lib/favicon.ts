import type { LogoVariantId, ThemePaletteId } from "./appearance";

interface FaviconColors {
  brand: string;
  brandLight: string;
  brandFill: string;
  brandDeep: string;
  positive: string;
  border: string;
}

const FAVICON_PALETTE_COLORS: Record<ThemePaletteId, FaviconColors> = {
  "bahi-terracotta": {
    brand: "#ea580c",
    brandLight: "#fb923c",
    brandFill: "#c2410c",
    brandDeep: "#9a3412",
    positive: "#34d399",
    border: "#2c2623",
  },
  "sindoor-ledger": {
    brand: "#dc2626",
    brandLight: "#f87171",
    brandFill: "#b91c1c",
    brandDeep: "#7f1d1d",
    positive: "#34d399",
    border: "#2e2323",
  },
  "kisan-brass": {
    brand: "#d97706",
    brandLight: "#fbbf24",
    brandFill: "#9a5b00",
    brandDeep: "#713f12",
    positive: "#34d399",
    border: "#2e2a22",
  },
  "chai-slate": {
    brand: "#14b8a6",
    brandLight: "#5eead4",
    brandFill: "#0f5e63",
    brandDeep: "#0b4145",
    positive: "#4ade80",
    border: "#243033",
  },
  "midnight-ink": {
    brand: "#2563eb",
    brandLight: "#60a5fa",
    brandFill: "#1d4ed8",
    brandDeep: "#1e3a8a",
    positive: "#34d399",
    border: "#1e293b",
  },
};

export function buildFaviconSvg(
  logo: LogoVariantId,
  palette: ThemePaletteId,
): string {
  const c = FAVICON_PALETTE_COLORS[palette];

  if (logo === "tally-cross") {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" fill="none"><defs><linearGradient id="tc-ac" x1="28" y1="16" x2="50" y2="48" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="${c.brandLight}"/><stop offset="100%" stop-color="${c.brand}"/></linearGradient></defs><rect x="4" y="4" width="56" height="56" rx="14" fill="#141210" stroke="${c.border}" stroke-width="1.5"/><path d="M16 16H23V41H44V48H16V16Z" fill="#FAFAFA"/><path d="M30 16L49 38L43.5 42.5L24.5 20.5L30 16Z" fill="url(#tc-ac)"/><path d="M49 20.5L32.5 39.5L27 35L43.5 16L49 20.5Z" fill="${c.positive}"/></svg>`;
  }

  if (logo === "rupee-seal") {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" fill="none"><defs><linearGradient id="rs-bg" x1="6" y1="6" x2="58" y2="58" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="${c.brandFill}"/><stop offset="100%" stop-color="${c.brandDeep}"/></linearGradient></defs><rect x="4" y="4" width="56" height="56" rx="16" fill="url(#rs-bg)"/><rect x="9.5" y="9.5" width="45" height="45" rx="11" stroke="#FFFFFF" stroke-opacity="0.45" stroke-width="1.5"/><path d="M19 20H45" stroke="#FFFFFF" stroke-width="3.75" stroke-linecap="round"/><path d="M19 27.5H40" stroke="#FFFFFF" stroke-opacity="0.78" stroke-width="3.25" stroke-linecap="round"/><path d="M23 20V44H32" stroke="#FFFFFF" stroke-width="3.75" stroke-linecap="round" stroke-linejoin="round"/><path d="M32 33L44 45" stroke="#FFFFFF" stroke-width="3.75" stroke-linecap="round"/><path d="M44 33L32 45" stroke="#FFFFFF" stroke-opacity="0.78" stroke-width="3.75" stroke-linecap="round"/></svg>`;
  }

  if (logo === "flow-balance") {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" fill="none"><defs><linearGradient id="fb-up" x1="16" y1="44" x2="48" y2="16" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="${c.brand}"/><stop offset="100%" stop-color="${c.brandLight}"/></linearGradient></defs><rect x="4" y="4" width="56" height="56" rx="14" fill="#171717" stroke="${c.border}" stroke-width="1.5"/><path d="M18 19L45 46" stroke="#E5E5E5" stroke-width="5.5" stroke-linecap="round"/><circle cx="32" cy="32" r="5.5" fill="#171717"/><path d="M18 46L45 19" stroke="url(#fb-up)" stroke-width="5.5" stroke-linecap="round"/><path d="M35.5 18H46V28.5" stroke="${c.brandLight}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M16 51H48" stroke="${c.positive}" stroke-width="3" stroke-linecap="round"/></svg>`;
  }

  if (logo === "khatabook-grid") {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" fill="none"><rect x="4" y="4" width="56" height="56" rx="14" fill="${c.brandFill}"/><rect x="13" y="16" width="14" height="4.5" rx="2.25" fill="#FFFFFF" fill-opacity="0.96"/><rect x="13" y="25.5" width="11" height="4.5" rx="2.25" fill="#FFFFFF" fill-opacity="0.7"/><rect x="13" y="35" width="14" height="4.5" rx="2.25" fill="#FFFFFF" fill-opacity="0.7"/><rect x="13" y="44.5" width="38" height="3.5" rx="1.75" fill="#FFFFFF" fill-opacity="0.96"/><rect x="30.5" y="15" width="2" height="26" rx="1" fill="#FFFFFF" fill-opacity="0.32"/><path d="M36.5 17.5L50 38.5" stroke="#FFFFFF" stroke-width="4.5" stroke-linecap="round"/><path d="M50 17.5L36.5 38.5" stroke="#FFFFFF" stroke-width="4.5" stroke-linecap="round"/></svg>`;
  }

  // Default: bahi-mark
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" fill="none"><defs><linearGradient id="bm-bg" x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="${c.brand}"/><stop offset="100%" stop-color="${c.brandDeep}"/></linearGradient></defs><rect x="4" y="4" width="56" height="56" rx="14" fill="url(#bm-bg)"/><rect x="14" y="13" width="3.5" height="38" rx="1.75" fill="#FFFFFF" fill-opacity="0.35"/><path d="M21 15H36L47 26V48C47 49.6569 45.6569 51 44 51H21C19.3431 51 18 49.6569 18 48V18C18 16.3431 19.3431 15 21 15Z" fill="#FFFFFF" fill-opacity="0.14"/><path d="M36 15V23C36 24.6569 37.3431 26 39 26H47L36 15Z" fill="#FFFFFF" fill-opacity="0.82"/><path d="M22.5 19V45.5H42.5" stroke="#FFFFFF" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M29.5 29.5L41.5 41.5" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round"/><path d="M41.5 29.5L29.5 41.5" stroke="#FFFFFF" stroke-opacity="0.78" stroke-width="4" stroke-linecap="round"/></svg>`;
}

export function buildFaviconDataUri(
  logo: LogoVariantId,
  palette: ThemePaletteId,
): string {
  return `data:image/svg+xml,${encodeURIComponent(buildFaviconSvg(logo, palette))}`;
}

export function applyDocumentFavicon(
  logo: LogoVariantId,
  palette: ThemePaletteId,
): void {
  if (typeof document === "undefined" || !document.head) return;

  const href = buildFaviconDataUri(logo, palette);
  const existing = document.head.querySelectorAll<HTMLLinkElement>(
    'link[rel="icon"], link[rel="shortcut icon"]',
  );

  let managed = document.head.querySelector<HTMLLinkElement>(
    'link[data-ledgerx-favicon="true"]',
  );

  for (const link of existing) {
    if (link !== managed) {
      link.remove();
    }
  }

  if (!managed) {
    managed = document.createElement("link");
    managed.rel = "icon";
    managed.type = "image/svg+xml";
    managed.dataset.ledgerxFavicon = "true";
    document.head.appendChild(managed);
  }

  managed.href = href;
}
