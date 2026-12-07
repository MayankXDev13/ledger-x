"use client";

import { useEffect, useRef } from "react";
import { useSettings } from "@/hooks/useSettings";
import { useAppearance } from "@/components/providers/AppearanceProvider";
import { isLogoVariantId, isThemePaletteId } from "@/lib/appearance";

/**
 * Keeps local theme & logo appearance synchronized with the authenticated
 * user's server-stored `/settings` record across devices.
 */
export function AppearanceSync() {
  const { data: settings } = useSettings();
  const { setPalette, setLogo } = useAppearance();
  const lastApplied = useRef<{
    themePalette: string | null | undefined;
    logoVariant: string | null | undefined;
  }>({
    themePalette: undefined,
    logoVariant: undefined,
  });

  useEffect(() => {
    if (!settings) return;

    if (
      settings.themePalette !== lastApplied.current.themePalette &&
      isThemePaletteId(settings.themePalette)
    ) {
      lastApplied.current.themePalette = settings.themePalette;
      setPalette(settings.themePalette);
    }

    if (
      settings.logoVariant !== lastApplied.current.logoVariant &&
      isLogoVariantId(settings.logoVariant)
    ) {
      lastApplied.current.logoVariant = settings.logoVariant;
      setLogo(settings.logoVariant);
    }
  }, [settings, setPalette, setLogo]);

  return null;
}
