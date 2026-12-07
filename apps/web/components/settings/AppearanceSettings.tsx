"use client";

import { useTheme } from "next-themes";
import { Check, Moon, Palette, Sparkles, Sun } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAppearance } from "@/components/providers/AppearanceProvider";
import { useUpdateSettings } from "@/hooks/useSettings";
import { BrandLogo } from "@/components/BrandLogo";
import {
  LOGO_VARIANTS,
  THEME_PALETTES,
  type LogoVariantId,
  type ThemePaletteId,
} from "@/lib/appearance";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export function AppearanceSettings() {
  const { theme, setTheme } = useTheme();
  const { palette, setPalette, logo, setLogo } = useAppearance();
  const updateSettings = useUpdateSettings();

  const handleSelectPalette = (id: ThemePaletteId, name: string) => {
    setPalette(id);
    updateSettings.mutate(
      { themePalette: id },
      { onSuccess: () => toast.success(`Theme synced: ${name}`) },
    );
  };

  const handleSelectLogo = (id: LogoVariantId, name: string) => {
    setLogo(id);
    updateSettings.mutate(
      { logoVariant: id },
      { onSuccess: () => toast.success(`Logo synced: ${name}`) },
    );
  };

  const isDark = theme !== "light";

  return (
    <div className="space-y-5">
      {/* Light / Dark Mode */}
      <Card className="border-border/60 bg-card">
        <CardHeader className="pb-3 pt-5 px-5">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-primary/10 text-brand-text flex items-center justify-center shrink-0">
              {isDark ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </div>
            <div>
              <CardTitle className="text-sm font-semibold text-foreground">
                Color mode
              </CardTitle>
              <p className="text-xs text-muted-foreground mt-0.5">
                Switch between OLED dark mode and daylight counter light mode.
              </p>
            </div>
          </div>
        </CardHeader>
        <CardContent className="px-5 pb-5">
          <div
            role="radiogroup"
            aria-label="Color mode"
            className="grid grid-cols-2 gap-3 max-w-sm"
          >
            {[
              { id: "dark", label: "Dark mode", sub: "OLED counter", icon: Moon },
              { id: "light", label: "Light mode", sub: "Daylight paper", icon: Sun },
            ].map(({ id, label, sub, icon: ModeIcon }) => {
              const selected = (id === "dark" && isDark) || (id === "light" && !isDark);
              return (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setTheme(id)}
                  className={cn(
                    "flex items-center gap-3 rounded-xl border p-3 text-left transition-all cursor-pointer",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    selected
                      ? "border-primary bg-primary/10"
                      : "border-border bg-background hover:bg-muted/50",
                  )}
                >
                  <div
                    className={cn(
                      "w-8 h-8 rounded-lg flex items-center justify-center shrink-0",
                      selected
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted text-muted-foreground",
                    )}
                  >
                    <ModeIcon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-foreground truncate">
                      {label}
                    </p>
                    <p className="text-xs text-muted-foreground truncate">{sub}</p>
                  </div>
                  {selected && (
                    <Check className="w-4 h-4 text-brand-text shrink-0" aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* 5 Theme Palettes */}
      <Card className="border-border/60 bg-card">
        <CardHeader className="pb-3 pt-5 px-5">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-primary/10 text-brand-text flex items-center justify-center shrink-0">
              <Palette className="w-4 h-4" />
            </div>
            <div>
              <CardTitle className="text-sm font-semibold text-foreground">
                Theme palette
              </CardTitle>
              <p className="text-xs text-muted-foreground mt-0.5">
                Pick from 5 WCAG AA contrast-verified palettes. Money-received and overdue colors stay distinct in every theme.
              </p>
            </div>
          </div>
        </CardHeader>
        <CardContent className="px-5 pb-5">
          <div
            role="radiogroup"
            aria-label="Theme palette"
            className="grid grid-cols-1 sm:grid-cols-2 gap-3"
          >
            {THEME_PALETTES.map((item) => {
              const selected = palette === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => handleSelectPalette(item.id, item.name)}
                  className={cn(
                    "group flex flex-col gap-3 rounded-xl border p-3.5 text-left transition-all cursor-pointer",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    selected
                      ? "border-primary bg-primary/10 ring-1 ring-primary/40"
                      : "border-border bg-background hover:bg-muted/40",
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-foreground">
                          {item.name}
                        </span>
                        <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-muted text-muted-foreground">
                          {item.badge}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                        {item.tagline}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "w-5 h-5 rounded-full border flex items-center justify-center shrink-0 mt-0.5",
                        selected
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-card",
                      )}
                      aria-hidden="true"
                    >
                      {selected && <Check className="w-3 h-3" />}
                    </span>
                  </div>

                  {/* Swatch preview bar */}
                  <div className="flex items-center gap-1.5 pt-1">
                    {[
                      { color: item.swatches.primary, label: "Primary fill" },
                      { color: item.swatches.brandText, label: "Brand accent" },
                      { color: item.swatches.positive, label: "Payment received" },
                      { color: item.swatches.overdue, label: "Overdue 60+" },
                      { color: item.swatches.darkBg, label: "Dark surface" },
                      { color: item.swatches.lightBg, label: "Light surface" },
                    ].map((swatch) => (
                      <span
                        key={swatch.label}
                        title={`${swatch.label}: ${swatch.color}`}
                        className="h-5 flex-1 rounded-md border border-border/80"
                        style={{ backgroundColor: swatch.color }}
                      />
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* 5 Logo Styles */}
      <Card className="border-border/60 bg-card">
        <CardHeader className="pb-3 pt-5 px-5">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-primary/10 text-brand-text flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <CardTitle className="text-sm font-semibold text-foreground">
                Logo style
              </CardTitle>
              <p className="text-xs text-muted-foreground mt-0.5">
                Choose the Ledger-X mark shown in your sidebar, sign-in view, and printable statements. Each logo adapts to your active palette.
              </p>
            </div>
          </div>
        </CardHeader>
        <CardContent className="px-5 pb-5">
          <div
            role="radiogroup"
            aria-label="Logo style"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3"
          >
            {LOGO_VARIANTS.map((item) => {
              const selected = logo === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => handleSelectLogo(item.id, item.name)}
                  className={cn(
                    "flex flex-col gap-3 rounded-xl border p-3.5 text-left transition-all cursor-pointer",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    selected
                      ? "border-primary bg-primary/10 ring-1 ring-primary/40"
                      : "border-border bg-background hover:bg-muted/40",
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <BrandLogo variant={item.id} size={40} className="shrink-0" />
                      <span className="text-sm font-bold tracking-tight text-foreground">
                        Ledger<span className="text-brand-text">-X</span>
                      </span>
                    </div>
                    <span
                      className={cn(
                        "w-5 h-5 rounded-full border flex items-center justify-center shrink-0",
                        selected
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-card",
                      )}
                      aria-hidden="true"
                    >
                      {selected && <Check className="w-3 h-3" />}
                    </span>
                  </div>

                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-foreground">
                        {item.name}
                      </span>
                      <span className="text-xs px-1.5 py-0.5 rounded-full bg-muted text-muted-foreground">
                        {item.badge}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                      {item.tagline}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
