import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useAppearance } from "@/lib/appearance-provider";
import { useSettings } from "@/hooks/useSettings";
import { BrandLogo } from "@/components/BrandLogo";
import { SectionHeader } from "@/components/SectionHeader";
import {
  LOGO_VARIANTS,
  MOBILE_THEMES,
  type LogoVariantId,
  type ThemePaletteId,
} from "@/lib/theme";

/**
 * Lets mobile users choose between the 5 OLED theme palettes and 5 vector
 * logos. Changes apply immediately locally and sync to `/settings` across devices.
 */
export function AppearancePicker() {
  const { palette, setPalette, logo, setLogo, colors } = useAppearance();
  const { update } = useSettings();

  const handleSelectPalette = (id: ThemePaletteId) => {
    setPalette(id);
    update({ themePalette: id }).catch(() => undefined);
  };

  const handleSelectLogo = (id: LogoVariantId) => {
    setLogo(id);
    update({ logoVariant: id }).catch(() => undefined);
  };

  return (
    <View>
      {/* 5 Theme Palettes */}
      <View className="mb-6">
        <SectionHeader label="Theme palette" className="mb-3" />
        <View className="gap-3">
          {MOBILE_THEMES.map((preset) => {
            const selected = palette === preset.id;
            return (
              <Pressable
                key={preset.id}
                onPress={() => handleSelectPalette(preset.id)}
                className={`rounded-2xl border p-4 active:opacity-85 ${
                  selected
                    ? "border-brand-primary bg-surface-raised"
                    : "border-line bg-surface"
                }`}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={`Theme ${preset.name}`}
              >
                <View className="flex-row items-start justify-between gap-3">
                  <View className="flex-1">
                    <View className="flex-row items-center gap-2">
                      <Text className="font-mukta-bold text-[15px] text-ink">
                        {preset.name}
                      </Text>
                      <View className="rounded-full bg-surface-raised px-2 py-0.5 border border-line">
                        <Text className="font-plex text-[10px] uppercase text-ink-muted">
                          {preset.badge}
                        </Text>
                      </View>
                    </View>
                    <Text className="mt-1 font-mukta text-[13px] text-ink-muted">
                      {preset.tagline}
                    </Text>
                  </View>
                  <View
                    className={`h-6 w-6 items-center justify-center rounded-full border ${
                      selected
                        ? "border-brand-primary bg-brand-primary-fill"
                        : "border-line bg-bg"
                    }`}
                  >
                    {selected ? (
                      <Ionicons
                        name="checkmark"
                        size={14}
                        color={colors.white}
                      />
                    ) : null}
                  </View>
                </View>

                {/* Swatch preview row */}
                <View className="mt-3 flex-row gap-2">
                  {[
                    preset.colors.brandFill,
                    preset.colors.brandText,
                    preset.colors.positive,
                    preset.colors.dangerText,
                    preset.colors.bg,
                    preset.colors.surface,
                  ].map((swatch, idx) => (
                    <View
                      key={`${preset.id}-s-${idx}`}
                      className="h-5 flex-1 rounded-md border border-line"
                      style={{ backgroundColor: swatch }}
                    />
                  ))}
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* 5 Logo Styles */}
      <View className="mb-6">
        <SectionHeader label="Logo style" className="mb-3" />
        <View className="gap-3">
          {LOGO_VARIANTS.map((variant) => {
            const selected = logo === variant.id;
            return (
              <Pressable
                key={variant.id}
                onPress={() => handleSelectLogo(variant.id)}
                className={`flex-row items-center gap-3.5 rounded-2xl border p-3.5 active:opacity-85 ${
                  selected
                    ? "border-brand-primary bg-surface-raised"
                    : "border-line bg-surface"
                }`}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={`Logo ${variant.name}`}
              >
                <BrandLogo
                  variant={variant.id}
                  size={44}
                  paletteColors={colors}
                />
                <View className="flex-1">
                  <View className="flex-row items-center gap-2">
                    <Text className="font-mukta-bold text-[15px] text-ink">
                      {variant.name}
                    </Text>
                    <View className="rounded-full bg-surface-raised px-2 py-0.5 border border-line">
                      <Text className="font-plex text-[10px] uppercase text-ink-muted">
                        {variant.badge}
                      </Text>
                    </View>
                  </View>
                  <Text className="mt-0.5 font-mukta text-[13px] text-ink-muted">
                    {variant.tagline}
                  </Text>
                </View>
                <View
                  className={`h-6 w-6 items-center justify-center rounded-full border ${
                    selected
                      ? "border-brand-primary bg-brand-primary-fill"
                      : "border-line bg-bg"
                  }`}
                >
                  {selected ? (
                    <Ionicons
                      name="checkmark"
                      size={14}
                      color={colors.white}
                    />
                  ) : null}
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}
