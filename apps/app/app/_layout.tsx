import { useEffect, useRef } from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import AuthGuard from "@/components/AuthGuard";
import { AppLockGate } from "@/components/AppLockGate";
import { publicRoutes } from "@/lib/auth";
import "../global.css";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { SessionProvider } from "@/lib/session-provider";
import { SettingsProvider, useSharedSettings } from "@/lib/settings-provider";
import { FeatureFlagsProvider } from "@/lib/feature-flags-provider";
import { AppearanceProvider, useAppearance } from "@/lib/appearance-provider";
import { isLogoVariantId, isThemePaletteId } from "@/lib/theme";
import { OfflineQueueProvider } from "@/hooks/useOfflineQueue";
import { QueryProvider } from "@/components/providers/QueryProvider";
import { StyleSheet } from "react-native";
import {
  useFonts,
  Mukta_400Regular,
  Mukta_500Medium,
  Mukta_600SemiBold,
  Mukta_700Bold,
  Mukta_800ExtraBold,
} from "@expo-google-fonts/mukta";
import { IBMPlexMono_500Medium } from "@expo-google-fonts/ibm-plex-mono";

function AppearanceSync() {
  const { settings } = useSharedSettings();
  const { setPalette, setLogo, hydrated } = useAppearance();
  const lastApplied = useRef<{
    themePalette: string | null | undefined;
    logoVariant: string | null | undefined;
  }>({
    themePalette: undefined,
    logoVariant: undefined,
  });

  useEffect(() => {
    if (!hydrated || !settings) return;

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
  }, [hydrated, settings, setPalette, setLogo]);

  return null;
}

function ThemedRootShell() {
  const { colors, themeVars } = useAppearance();

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: colors.bg }, themeVars]}
      edges={["left", "right"]}
    >
      {/* One query cache, session, settings copy, flag registry and offline
          queue for the app. */}
      <QueryProvider>
        <SessionProvider>
          <SettingsProvider>
            <AppearanceSync />
            <FeatureFlagsProvider>
              <OfflineQueueProvider>
                <AuthGuard>
                  <AppLockGate>
                    <Stack
                      screenOptions={{
                        headerShown: false,
                        contentStyle: { backgroundColor: colors.bg },
                      }}
                    />
                  </AppLockGate>
                </AuthGuard>
              </OfflineQueueProvider>
            </FeatureFlagsProvider>
          </SettingsProvider>
        </SessionProvider>
      </QueryProvider>
    </SafeAreaView>
  );
}

/*
 * Fonts are loaded opportunistically: a slow or failed font load falls back
 * to the system face instead of blanking the app. Money still uses tabular
 * numerals, so alignment survives the fallback.
 */
export default function RootLayout() {
  useFonts({
    Mukta_400Regular,
    Mukta_500Medium,
    Mukta_600SemiBold,
    Mukta_700Bold,
    Mukta_800ExtraBold,
    IBMPlexMono_500Medium,
  });

  return (
    <SafeAreaProvider>
      {/* Global status bar */}
      <StatusBar style="light" />
      <AppearanceProvider>
        <ThemedRootShell />
      </AppearanceProvider>
    </SafeAreaProvider>
  );
}

export { publicRoutes };

const styles = StyleSheet.create({
  container: { flex: 1 },
});
