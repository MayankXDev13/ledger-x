import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Path,
  Rect,
  Stop,
} from "react-native-svg";
import { useAppearance } from "@/lib/appearance-provider";
import type { LogoVariantId, ThemeColors } from "@/lib/theme";

interface BrandLogoProps {
  /** Override the user-selected logo (e.g. inside the Profile Appearance picker). */
  variant?: LogoVariantId;
  size?: number;
  /** Optional color palette override. Defaults to active theme colors. */
  paletteColors?: ThemeColors;
}

/**
 * Renders the user-selected Ledger-X vector logo mark using `react-native-svg`.
 * Every color pulls from the active theme tokens so logo and palette stay in sync.
 */
export function BrandLogo({
  variant,
  size = 36,
  paletteColors,
}: BrandLogoProps) {
  const { logo, colors: activeColors } = useAppearance();
  const active = variant ?? logo;
  const c = paletteColors ?? activeColors;
  const idPrefix = `lx-${active}-${size}`;

  if (active === "tally-cross") {
    return (
      <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
        <Defs>
          <LinearGradient
            id={`${idPrefix}-ac`}
            x1="28"
            y1="16"
            x2="50"
            y2="48"
            gradientUnits="userSpaceOnUse"
          >
            <Stop offset="0%" stopColor={c.brandText} />
            <Stop offset="100%" stopColor={c.brand} />
          </LinearGradient>
        </Defs>
        <Rect
          x="4"
          y="4"
          width="56"
          height="56"
          rx="14"
          fill={c.surface}
          stroke={c.line}
          strokeWidth="1.5"
        />
        <Path d="M16 16H23V41H44V48H16V16Z" fill={c.ink} />
        <Path
          d="M30 16L49 38L43.5 42.5L24.5 20.5L30 16Z"
          fill={`url(#${idPrefix}-ac)`}
        />
        <Path
          d="M49 20.5L32.5 39.5L27 35L43.5 16L49 20.5Z"
          fill={c.positive}
        />
      </Svg>
    );
  }

  if (active === "rupee-seal") {
    return (
      <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
        <Defs>
          <LinearGradient
            id={`${idPrefix}-bg`}
            x1="6"
            y1="6"
            x2="58"
            y2="58"
            gradientUnits="userSpaceOnUse"
          >
            <Stop offset="0%" stopColor={c.brandFill} />
            <Stop offset="100%" stopColor={c.brandDeep} />
          </LinearGradient>
        </Defs>
        <Rect
          x="4"
          y="4"
          width="56"
          height="56"
          rx="16"
          fill={`url(#${idPrefix}-bg)`}
        />
        <Rect
          x="9.5"
          y="9.5"
          width="45"
          height="45"
          rx="11"
          stroke={c.brandSoft}
          strokeOpacity="0.45"
          strokeWidth="1.5"
        />
        <Path
          d="M19 20H45"
          stroke={c.white}
          strokeWidth="3.75"
          strokeLinecap="round"
        />
        <Path
          d="M19 27.5H40"
          stroke={c.brandSoft}
          strokeWidth="3.25"
          strokeLinecap="round"
        />
        <Path
          d="M23 20V44H32"
          stroke={c.white}
          strokeWidth="3.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Path
          d="M32 33L44 45"
          stroke={c.white}
          strokeWidth="3.75"
          strokeLinecap="round"
        />
        <Path
          d="M44 33L32 45"
          stroke={c.brandSoft}
          strokeWidth="3.75"
          strokeLinecap="round"
        />
      </Svg>
    );
  }

  if (active === "flow-balance") {
    return (
      <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
        <Defs>
          <LinearGradient
            id={`${idPrefix}-up`}
            x1="16"
            y1="44"
            x2="48"
            y2="16"
            gradientUnits="userSpaceOnUse"
          >
            <Stop offset="0%" stopColor={c.brand} />
            <Stop offset="100%" stopColor={c.brandText} />
          </LinearGradient>
        </Defs>
        <Rect
          x="4"
          y="4"
          width="56"
          height="56"
          rx="14"
          fill={c.surface}
          stroke={c.line}
          strokeWidth="1.5"
        />
        <Path
          d="M18 19L45 46"
          stroke={c.ink}
          strokeOpacity="0.9"
          strokeWidth="5.5"
          strokeLinecap="round"
        />
        <Circle cx="32" cy="32" r="5.5" fill={c.surface} />
        <Path
          d="M18 46L45 19"
          stroke={`url(#${idPrefix}-up)`}
          strokeWidth="5.5"
          strokeLinecap="round"
        />
        <Path
          d="M35.5 18H46V28.5"
          stroke={c.brandText}
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Path
          d="M16 51H48"
          stroke={c.positive}
          strokeWidth="3"
          strokeLinecap="round"
        />
      </Svg>
    );
  }

  if (active === "khatabook-grid") {
    return (
      <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
        <Rect x="4" y="4" width="56" height="56" rx="14" fill={c.brandFill} />
        <Rect
          x="13"
          y="16"
          width="14"
          height="4.5"
          rx="2.25"
          fill={c.white}
          fillOpacity="0.95"
        />
        <Rect
          x="13"
          y="25.5"
          width="11"
          height="4.5"
          rx="2.25"
          fill={c.brandSoft}
          fillOpacity="0.72"
        />
        <Rect
          x="13"
          y="35"
          width="14"
          height="4.5"
          rx="2.25"
          fill={c.brandSoft}
          fillOpacity="0.72"
        />
        <Rect
          x="13"
          y="44.5"
          width="38"
          height="3.5"
          rx="1.75"
          fill={c.white}
          fillOpacity="0.95"
        />
        <Rect
          x="30.5"
          y="15"
          width="2"
          height="26"
          rx="1"
          fill={c.brandSoft}
          fillOpacity="0.35"
        />
        <Path
          d="M36.5 17.5L50 38.5"
          stroke={c.white}
          strokeWidth="4.5"
          strokeLinecap="round"
        />
        <Path
          d="M50 17.5L36.5 38.5"
          stroke={c.white}
          strokeWidth="4.5"
          strokeLinecap="round"
        />
      </Svg>
    );
  }

  // Default: bahi-mark
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
      <Defs>
        <LinearGradient
          id={`${idPrefix}-bg`}
          x1="8"
          y1="6"
          x2="56"
          y2="58"
          gradientUnits="userSpaceOnUse"
        >
          <Stop offset="0%" stopColor={c.brand} />
          <Stop offset="100%" stopColor={c.brandDeep} />
        </LinearGradient>
      </Defs>
      <Rect
        x="4"
        y="4"
        width="56"
        height="56"
        rx="14"
        fill={`url(#${idPrefix}-bg)`}
      />
      <Rect
        x="14"
        y="13"
        width="3.5"
        height="38"
        rx="1.75"
        fill={c.brandSoft}
        fillOpacity="0.35"
      />
      <Path
        d="M21 15H36L47 26V48C47 49.6569 45.6569 51 44 51H21C19.3431 51 18 49.6569 18 48V18C18 16.3431 19.3431 15 21 15Z"
        fill={c.white}
        fillOpacity="0.14"
      />
      <Path
        d="M36 15V23C36 24.6569 37.3431 26 39 26H47L36 15Z"
        fill={c.brandSoft}
        fillOpacity="0.9"
      />
      <Path
        d="M22.5 19V45.5H42.5"
        stroke={c.white}
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M29.5 29.5L41.5 41.5"
        stroke={c.white}
        strokeWidth="4"
        strokeLinecap="round"
      />
      <Path
        d="M41.5 29.5L29.5 41.5"
        stroke={c.brandSoft}
        strokeWidth="4"
        strokeLinecap="round"
      />
    </Svg>
  );
}
