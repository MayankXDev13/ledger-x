import { requireOptionalNativeModule } from "expo-modules-core";
import type { LogoVariantId } from "@/lib/theme";

interface NativeAppIconModule {
  getIconName(): string;
  setIconName(variantId: string): Promise<boolean>;
}

const nativeAppIcon = requireOptionalNativeModule<NativeAppIconModule>("AppIcon");

export function isDynamicAppIconSupported(): boolean {
  return nativeAppIcon !== null;
}

export function getNativeAppIcon(): LogoVariantId | null {
  if (!nativeAppIcon) return null;
  try {
    return nativeAppIcon.getIconName() as LogoVariantId;
  } catch {
    return null;
  }
}

export async function setNativeAppIcon(
  variantId: LogoVariantId,
): Promise<boolean> {
  if (!nativeAppIcon) return false;
  try {
    return await nativeAppIcon.setIconName(variantId);
  } catch {
    return false;
  }
}
