/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./App.{js,jsx,ts,tsx}",
    "./app/**/*.{js,jsx,ts,tsx}",
    "./components/**/*.{js,jsx,ts,tsx}",
  ],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        bg: "rgb(var(--lx-bg) / <alpha-value>)",
        surface: "rgb(var(--lx-surface) / <alpha-value>)",
        "surface-raised": "rgb(var(--lx-surface-raised) / <alpha-value>)",
        line: "rgb(var(--lx-line) / <alpha-value>)",
        ink: "rgb(var(--lx-ink) / <alpha-value>)",
        "ink-muted": "rgb(var(--lx-ink-muted) / <alpha-value>)",
        positive: "rgb(var(--lx-positive) / <alpha-value>)",
        aging: {
          "0-30": "rgb(var(--lx-aging-0) / <alpha-value>)",
          "31-60": "rgb(var(--lx-aging-1) / <alpha-value>)",
          older: "rgb(var(--lx-aging-2) / <alpha-value>)",
        },
        danger: "rgb(var(--lx-danger) / <alpha-value>)",
        "danger-text": "rgb(var(--lx-danger-text) / <alpha-value>)",
        brand: {
          dark: "rgb(var(--lx-bg) / <alpha-value>)",
          card: "rgb(var(--lx-surface) / <alpha-value>)",
          border: "rgb(var(--lx-line) / <alpha-value>)",
          muted: "rgb(var(--lx-ink-muted) / <alpha-value>)",
          surface: "rgb(var(--lx-surface-raised) / <alpha-value>)",
          // Brand and action color; dynamically bound to active theme palette.
          primary: "rgb(var(--lx-brand-primary) / <alpha-value>)",
          "primary-fill": "rgb(var(--lx-brand-primary-fill) / <alpha-value>)",
          "primary-text": "rgb(var(--lx-brand-primary-text) / <alpha-value>)",
          soft: "rgb(var(--lx-brand-soft) / <alpha-value>)",
          accent: "rgb(var(--lx-brand-primary) / <alpha-value>)",
          avatar: "rgb(var(--lx-surface-raised) / <alpha-value>)",
        },
      },
      fontFamily: {
        mukta: ["Mukta_400Regular"],
        "mukta-medium": ["Mukta_500Medium"],
        "mukta-semibold": ["Mukta_600SemiBold"],
        "mukta-bold": ["Mukta_700Bold"],
        "mukta-black": ["Mukta_800ExtraBold"],
        plex: ["IBMPlexMono_500Medium"],
        mono: ["IBMPlexMono_500Medium"],
      },
    },
  },
  plugins: [],
};
