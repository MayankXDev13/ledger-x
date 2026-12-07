"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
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
import { applyDocumentFavicon } from "@/lib/favicon";

interface AppearanceContextValue {
  palette: ThemePaletteId;
  setPalette: (palette: ThemePaletteId) => void;
  logo: LogoVariantId;
  setLogo: (logo: LogoVariantId) => void;
}

const AppearanceContext = createContext<AppearanceContextValue | null>(null);

const listeners = new Set<() => void>();
let memoryPalette: ThemePaletteId = DEFAULT_THEME_PALETTE;
let memoryLogo: LogoVariantId = DEFAULT_LOGO_VARIANT;

function notifyListeners() {
  for (const listener of listeners) listener();
}

function subscribe(callback: () => void) {
  listeners.add(callback);
  const onStorage = (event: StorageEvent) => {
    if (
      event.key === THEME_PALETTE_STORAGE_KEY ||
      event.key === LOGO_VARIANT_STORAGE_KEY ||
      event.key === null
    ) {
      callback();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(callback);
    window.removeEventListener("storage", onStorage);
  };
}

function readPaletteSnapshot(): ThemePaletteId {
  try {
    const raw = window.localStorage.getItem(THEME_PALETTE_STORAGE_KEY);
    if (raw !== null) {
      memoryPalette = parseThemePalette(raw);
    }
    return memoryPalette;
  } catch {
    return memoryPalette;
  }
}

function readLogoSnapshot(): LogoVariantId {
  try {
    const raw = window.localStorage.getItem(LOGO_VARIANT_STORAGE_KEY);
    if (raw !== null) {
      memoryLogo = parseLogoVariant(raw);
    }
    return memoryLogo;
  } catch {
    return memoryLogo;
  }
}

function getDefaultPalette(): ThemePaletteId {
  return DEFAULT_THEME_PALETTE;
}

function getDefaultLogo(): LogoVariantId {
  return DEFAULT_LOGO_VARIANT;
}

export function AppearanceProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const palette = useSyncExternalStore(
    subscribe,
    readPaletteSnapshot,
    getDefaultPalette,
  );
  const logo = useSyncExternalStore(
    subscribe,
    readLogoSnapshot,
    getDefaultLogo,
  );

  useEffect(() => {
    document.documentElement.dataset.theme = palette;
  }, [palette]);

  useEffect(() => {
    applyDocumentFavicon(logo, palette);
  }, [logo, palette]);

  const setPalette = useCallback((next: ThemePaletteId) => {
    memoryPalette = next;
    document.documentElement.dataset.theme = next;
    try {
      window.localStorage.setItem(THEME_PALETTE_STORAGE_KEY, next);
    } catch {
      // Ignore storage quota / private mode failures; memoryPalette preserves choice.
    }
    notifyListeners();
  }, []);

  const setLogo = useCallback((next: LogoVariantId) => {
    memoryLogo = next;
    try {
      window.localStorage.setItem(LOGO_VARIANT_STORAGE_KEY, next);
    } catch {
      // Ignore storage quota / private mode failures; memoryLogo preserves choice.
    }
    notifyListeners();
  }, []);

  const value = useMemo(
    () => ({ palette, setPalette, logo, setLogo }),
    [palette, setPalette, logo, setLogo],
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
    };
  }
  return context;
}
