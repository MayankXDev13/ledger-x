"use client";

import { useId } from "react";
import { useAppearance } from "@/components/providers/AppearanceProvider";
import type { LogoVariantId } from "@/lib/appearance";

interface BrandLogoProps {
  /** Override the active user-selected logo (e.g. inside the Settings picker). */
  variant?: LogoVariantId;
  /** Square icon size in pixels. */
  size?: number;
  className?: string;
  /** When true, adapts to sit cleanly on top of a colored brand panel. */
  onBrandPanel?: boolean;
}

/**
 * Renders the active Ledger-X vector logo mark.
 *
 * All fills and strokes bind to CSS theme variables (`--brand`, `--brand-fill`,
 * `--brand-deep`, `--brand-light`, `--brand-soft`, `--positive`) so whichever
 * of the 5 themes the user picks, the chosen logo harmonizes automatically.
 */
export function BrandLogo({
  variant,
  size = 36,
  className,
  onBrandPanel = false,
}: BrandLogoProps) {
  const { logo } = useAppearance();
  const active = variant ?? logo;
  const uid = useId().replace(/:/g, "");

  const bgTop = onBrandPanel ? "rgba(255,255,255,0.22)" : "var(--brand)";
  const bgBottom = onBrandPanel ? "rgba(255,255,255,0.12)" : "var(--brand-deep)";
  const solidFill = onBrandPanel ? "rgba(255,255,255,0.18)" : "var(--brand-fill)";

  if (active === "tally-cross") {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 64 64"
        width={size}
        height={size}
        fill="none"
        className={className}
        aria-hidden="true"
      >
        <defs>
          <linearGradient
            id={`tc-ac-${uid}`}
            x1="28"
            y1="16"
            x2="50"
            y2="48"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="var(--brand-light)" />
            <stop offset="100%" stopColor="var(--brand)" />
          </linearGradient>
        </defs>
        <rect
          x="4"
          y="4"
          width="56"
          height="56"
          rx="14"
          fill={onBrandPanel ? "rgba(0,0,0,0.35)" : "#141210"}
          stroke={onBrandPanel ? "rgba(255,255,255,0.28)" : "var(--border)"}
          strokeWidth="1.5"
        />
        <path d="M16 16H23V41H44V48H16V16Z" fill="#FAFAFA" />
        <path
          d="M30 16L49 38L43.5 42.5L24.5 20.5L30 16Z"
          fill={`url(#tc-ac-${uid})`}
        />
        <path
          d="M49 20.5L32.5 39.5L27 35L43.5 16L49 20.5Z"
          fill="var(--positive)"
        />
      </svg>
    );
  }

  if (active === "rupee-seal") {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 64 64"
        width={size}
        height={size}
        fill="none"
        className={className}
        aria-hidden="true"
      >
        <defs>
          <linearGradient
            id={`rs-bg-${uid}`}
            x1="6"
            y1="6"
            x2="58"
            y2="58"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor={solidFill} />
            <stop offset="100%" stopColor={bgBottom} />
          </linearGradient>
        </defs>
        <rect x="4" y="4" width="56" height="56" rx="16" fill={`url(#rs-bg-${uid})`} />
        <rect
          x="9.5"
          y="9.5"
          width="45"
          height="45"
          rx="11"
          stroke="#FFFFFF"
          strokeOpacity="0.45"
          strokeWidth="1.5"
        />
        <path d="M19 20H45" stroke="#FFFFFF" strokeWidth="3.75" strokeLinecap="round" />
        <path
          d="M19 27.5H40"
          stroke="#FFFFFF"
          strokeOpacity="0.78"
          strokeWidth="3.25"
          strokeLinecap="round"
        />
        <path
          d="M23 20V44H32"
          stroke="#FFFFFF"
          strokeWidth="3.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="M32 33L44 45" stroke="#FFFFFF" strokeWidth="3.75" strokeLinecap="round" />
        <path
          d="M44 33L32 45"
          stroke="#FFFFFF"
          strokeOpacity="0.78"
          strokeWidth="3.75"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (active === "flow-balance") {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 64 64"
        width={size}
        height={size}
        fill="none"
        className={className}
        aria-hidden="true"
      >
        <defs>
          <linearGradient
            id={`fb-up-${uid}`}
            x1="16"
            y1="44"
            x2="48"
            y2="16"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="var(--brand)" />
            <stop offset="100%" stopColor="var(--brand-light)" />
          </linearGradient>
        </defs>
        <rect
          x="4"
          y="4"
          width="56"
          height="56"
          rx="14"
          fill={onBrandPanel ? "rgba(0,0,0,0.35)" : "#171717"}
          stroke={onBrandPanel ? "rgba(255,255,255,0.28)" : "var(--border)"}
          strokeWidth="1.5"
        />
        <path
          d="M18 19L45 46"
          stroke="#E5E5E5"
          strokeWidth="5.5"
          strokeLinecap="round"
        />
        <circle cx="32" cy="32" r="5.5" fill={onBrandPanel ? "#1F1A17" : "#171717"} />
        <path
          d="M18 46L45 19"
          stroke={`url(#fb-up-${uid})`}
          strokeWidth="5.5"
          strokeLinecap="round"
        />
        <path
          d="M35.5 18H46V28.5"
          stroke="var(--brand-light)"
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M16 51H48"
          stroke="var(--positive)"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (active === "khatabook-grid") {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 64 64"
        width={size}
        height={size}
        fill="none"
        className={className}
        aria-hidden="true"
      >
        <rect x="4" y="4" width="56" height="56" rx="14" fill={solidFill} />
        <rect x="13" y="16" width="14" height="4.5" rx="2.25" fill="#FFFFFF" fillOpacity="0.96" />
        <rect x="13" y="25.5" width="11" height="4.5" rx="2.25" fill="#FFFFFF" fillOpacity="0.7" />
        <rect x="13" y="35" width="14" height="4.5" rx="2.25" fill="#FFFFFF" fillOpacity="0.7" />
        <rect x="13" y="44.5" width="38" height="3.5" rx="1.75" fill="#FFFFFF" fillOpacity="0.96" />
        <rect x="30.5" y="15" width="2" height="26" rx="1" fill="#FFFFFF" fillOpacity="0.32" />
        <path d="M36.5 17.5L50 38.5" stroke="#FFFFFF" strokeWidth="4.5" strokeLinecap="round" />
        <path d="M50 17.5L36.5 38.5" stroke="#FFFFFF" strokeWidth="4.5" strokeLinecap="round" />
      </svg>
    );
  }

  // Default: bahi-mark
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id={`bm-bg-${uid}`}
          x1="8"
          y1="6"
          x2="56"
          y2="58"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor={bgTop} />
          <stop offset="100%" stopColor={bgBottom} />
        </linearGradient>
      </defs>
      <rect x="4" y="4" width="56" height="56" rx="14" fill={`url(#bm-bg-${uid})`} />
      <rect x="14" y="13" width="3.5" height="38" rx="1.75" fill="#FFFFFF" fillOpacity="0.35" />
      <path
        d="M21 15H36L47 26V48C47 49.6569 45.6569 51 44 51H21C19.3431 51 18 49.6569 18 48V18C18 16.3431 19.3431 15 21 15Z"
        fill="#FFFFFF"
        fillOpacity="0.14"
      />
      <path d="M36 15V23C36 24.6569 37.3431 26 39 26H47L36 15Z" fill="#FFFFFF" fillOpacity="0.82" />
      <path
        d="M22.5 19V45.5H42.5"
        stroke="#FFFFFF"
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M29.5 29.5L41.5 41.5" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" />
      <path
        d="M41.5 29.5L29.5 41.5"
        stroke="#FFFFFF"
        strokeOpacity="0.78"
        strokeWidth="4"
        strokeLinecap="round"
      />
    </svg>
  );
}
