"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  DEFAULT_LOGO_VARIANT,
  DEFAULT_THEME_PALETTE,
  LOGO_VARIANT_STORAGE_KEY,
  THEME_PALETTE_STORAGE_KEY,
  parseLogoVariant,
  parseThemePalette,
  type LogoVariantId,
  type ThemePaletteId,
} from "@/lib/appearance";

interface AppearanceContextValue {
  palette: ThemePaletteId;
  setPalette: (palette: ThemePaletteId) => void;
  logo: LogoVariantId;
  setLogo: (logo: LogoVariantId) => void;
  hydrated: boolean;
}

const AppearanceContext = createContext<AppearanceContextValue | null>(null);

function applyPaletteToDocument(palette: ThemePaletteId) {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.theme = palette;
}

export function AppearanceProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [palette, setPaletteState] = useState<ThemePaletteId>(
    DEFAULT_THEME_PALETTE,
  );
  const [logo, setLogoState] = useState<LogoVariantId>(DEFAULT_LOGO_VARIANT);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const savedPalette = parseThemePalette(
        window.localStorage.getItem(THEME_PALETTE_STORAGE_KEY),
      );
      const savedLogo = parseLogoVariant(
        window.localStorage.getItem(LOGO_VARIANT_STORAGE_KEY),
      );
      setPaletteState(savedPalette);
      setLogoState(savedLogo);
      applyPaletteToDocument(savedPalette);
    } catch {
      applyPaletteToDocument(DEFAULT_THEME_PALETTE);
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === THEME_PALETTE_STORAGE_KEY) {
        const next = parseThemePalette(event.newValue);
        setPaletteState(next);
        applyPaletteToDocument(next);
      } else if (event.key === LOGO_VARIANT_STORAGE_KEY) {
        setLogoState(parseLogoVariant(event.newValue));
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const setPalette = useCallback((next: ThemePaletteId) => {
    setPaletteState(next);
    applyPaletteToDocument(next);
    try {
      window.localStorage.setItem(THEME_PALETTE_STORAGE_KEY, next);
    } catch {
      // Ignore storage quota / private mode failures.
    }
  }, []);

  const setLogo = useCallback((next: LogoVariantId) => {
    setLogoState(next);
    try {
      window.localStorage.setItem(LOGO_VARIANT_STORAGE_KEY, next);
    } catch {
      // Ignore storage quota / private mode failures.
    }
  }, []);

  const value = useMemo(
    () => ({ palette, setPalette, logo, setLogo, hydrated }),
    [palette, setPalette, logo, setLogo, hydrated],
  );

  return (
    <AppearanceContext.Provider value={value}>
      {children}
    </AppearanceContext.Provider>
  );
}

export function useAppearance(): AppearanceContextValue {
  const context = useContext(AppearanceContext);
  if (!context) {
    return {
      palette: DEFAULT_THEME_PALETTE,
      setPalette: () => undefined,
      logo: DEFAULT_LOGO_VARIANT,
      setLogo: () => undefined,
      hydrated: false,
    };
  }
  return context;
}
