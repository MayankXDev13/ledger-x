import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { vars } from "nativewind";
import { setNativeAppIcon } from "@/modules/app-icon";
import {
  DEFAULT_LOGO_VARIANT,
  DEFAULT_THEME_PALETTE,
  LOGO_VARIANT_STORAGE_KEY,
  THEME_PALETTE_STORAGE_KEY,
  getThemeColors,
  getThemeCssVarMap,
  parseLogoVariant,
  parseThemePalette,
  type LogoVariantId,
  type ThemeColors,
  type ThemePaletteId,
} from "@/lib/theme";

interface AppearanceContextValue {
  palette: ThemePaletteId;
  setPalette: (palette: ThemePaletteId) => void;
  logo: LogoVariantId;
  setLogo: (logo: LogoVariantId) => void;
  colors: ThemeColors;
  themeVars: ReturnType<typeof vars>;
  hydrated: boolean;
}

const AppearanceContext = createContext<AppearanceContextValue | null>(null);

const DEFAULT_THEME_VARS = vars(getThemeCssVarMap(DEFAULT_THEME_PALETTE));

export function AppearanceProvider({ children }: { children: ReactNode }) {
  const [palette, setPaletteState] = useState<ThemePaletteId>(
    DEFAULT_THEME_PALETTE,
  );
  const [logo, setLogoState] = useState<LogoVariantId>(DEFAULT_LOGO_VARIANT);
  const [hydrated, setHydrated] = useState(false);
  const userUpdatedPaletteRef = useRef(false);
  const userUpdatedLogoRef = useRef(false);

  useEffect(() => {
    let active = true;
    Promise.all([
      AsyncStorage.getItem(THEME_PALETTE_STORAGE_KEY),
      AsyncStorage.getItem(LOGO_VARIANT_STORAGE_KEY),
    ])
      .then(([savedPalette, savedLogo]) => {
        if (!active) return;
        if (!userUpdatedPaletteRef.current) {
          setPaletteState(parseThemePalette(savedPalette));
        }
        if (!userUpdatedLogoRef.current) {
          setLogoState(parseLogoVariant(savedLogo));
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setHydrated(true);
      });

    return () => {
      active = false;
    };
  }, []);

  const setPalette = useCallback((next: ThemePaletteId) => {
    userUpdatedPaletteRef.current = true;
    setPaletteState(next);
    AsyncStorage.setItem(THEME_PALETTE_STORAGE_KEY, next).catch(() => undefined);
  }, []);

  const setLogo = useCallback((next: LogoVariantId) => {
    userUpdatedLogoRef.current = true;
    setLogoState(next);
    AsyncStorage.setItem(LOGO_VARIANT_STORAGE_KEY, next).catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    setNativeAppIcon(logo).catch(() => undefined);
  }, [hydrated, logo]);

  const activeColors = useMemo(() => getThemeColors(palette), [palette]);
  const themeVars = useMemo(() => vars(getThemeCssVarMap(palette)), [palette]);

  const value = useMemo<AppearanceContextValue>(
    () => ({
      palette,
      setPalette,
      logo,
      setLogo,
      colors: activeColors,
      themeVars,
      hydrated,
    }),
    [palette, setPalette, logo, setLogo, activeColors, themeVars, hydrated],
  );

  return (
    <AppearanceContext.Provider value={value}>
      {children}
    </AppearanceContext.Provider>
  );
}

export function useAppearance(): AppearanceContextValue {
  const ctx = useContext(AppearanceContext);
  if (!ctx) {
    return {
      palette: DEFAULT_THEME_PALETTE,
      setPalette: () => undefined,
      logo: DEFAULT_LOGO_VARIANT,
      setLogo: () => undefined,
      colors: getThemeColors(DEFAULT_THEME_PALETTE),
      themeVars: DEFAULT_THEME_VARS,
      hydrated: false,
    };
  }
  return ctx;
}
