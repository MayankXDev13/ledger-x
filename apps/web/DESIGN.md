---
name: Ledger-X Web
description: Counter-first digital khata visual system grounded in Bahi Terracotta paper, hairline-ruled registers, and unambiguous money semantics.
colors:
  brand-fill: "#c2410c"
  brand: "#ea580c"
  brand-deep: "#9a3412"
  brand-light: "#fb923c"
  brand-soft: "#ffedd5"
  brand-soft-dark: "#2e180d"
  positive: "#047857"
  positive-dark: "#34d399"
  destructive: "#be123c"
  destructive-dark: "#fb7185"
  aging-fresh: "#e8e1d8"
  aging-warn: "#df9ca0"
  aging-overdue: "#b43138"
  aging-fresh-dark: "#26211e"
  aging-warn-dark: "#4a232b"
  aging-overdue-dark: "#9f1239"
  bahi-paper: "#faf8f5"
  ledger-white: "#ffffff"
  warm-stone-muted: "#f2eee8"
  warm-stone-secondary: "#f3efe9"
  sidebar-parchment: "#f5f1eb"
  stone-hairline: "#e7e1d8"
  charcoal-ink: "#1c1917"
  stone-muted-ink: "#57534e"
  charred-stone-bg: "#0c0a09"
  dark-card: "#181412"
  dark-muted: "#241f1c"
  dark-hairline: "#2c2623"
  dark-muted-ink: "#a8a29e"
  chart-amber: "#b45309"
typography:
  display:
    fontFamily: "Mukta, sans-serif"
    fontSize: "2.6rem"
    fontWeight: 700
    lineHeight: 1.08
    letterSpacing: "-0.025em"
  hero-figure:
    fontFamily: "JetBrains Mono, monospace"
    fontSize: "2.75rem"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "-0.025em"
    fontFeature: "\"tnum\" 1"
  headline:
    fontFamily: "Mukta, sans-serif"
    fontSize: "1.875rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Mukta, sans-serif"
    fontSize: "1rem"
    fontWeight: 600
    lineHeight: 1.4
  body:
    fontFamily: "Mukta, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.6
  label:
    fontFamily: "JetBrains Mono, monospace"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1.33
    letterSpacing: "0.08em"
  amount:
    fontFamily: "JetBrains Mono, monospace"
    fontSize: "1.125rem"
    fontWeight: 700
    lineHeight: 1.25
    fontFeature: "\"tnum\" 1"
rounded:
  none: "0px"
  sm: "6px"
  md: "8px"
  lg: "12px"
  xl: "16px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
  2xl: "48px"
components:
  button-primary:
    backgroundColor: "{colors.brand-fill}"
    textColor: "{colors.ledger-white}"
    rounded: "{rounded.lg}"
    padding: "10px 20px"
    height: "44px"
  button-primary-hover:
    backgroundColor: "{colors.brand-deep}"
    textColor: "{colors.ledger-white}"
  button-outline:
    backgroundColor: "{colors.ledger-white}"
    textColor: "{colors.charcoal-ink}"
    rounded: "{rounded.lg}"
    padding: "10px 20px"
    height: "44px"
  button-outline-hover:
    backgroundColor: "{colors.warm-stone-muted}"
    textColor: "{colors.charcoal-ink}"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.charcoal-ink}"
    rounded: "{rounded.lg}"
    padding: "8px 14px"
    height: "44px"
  button-ghost-hover:
    backgroundColor: "{colors.warm-stone-muted}"
    textColor: "{colors.charcoal-ink}"
  button-destructive:
    backgroundColor: "{colors.destructive}"
    textColor: "{colors.ledger-white}"
    rounded: "{rounded.lg}"
    padding: "8px 16px"
    height: "36px"
  input-default:
    backgroundColor: "{colors.warm-stone-muted}"
    textColor: "{colors.charcoal-ink}"
    rounded: "{rounded.lg}"
    padding: "4px 12px"
    height: "36px"
  badge-pill:
    backgroundColor: "{colors.warm-stone-muted}"
    textColor: "{colors.stone-muted-ink}"
    rounded: "{rounded.full}"
    padding: "2px 10px"
    height: "20px"
  card-surface:
    backgroundColor: "{colors.ledger-white}"
    textColor: "{colors.charcoal-ink}"
    rounded: "{rounded.xl}"
    padding: "24px"
  aging-segment-fresh:
    backgroundColor: "{colors.aging-fresh}"
    textColor: "{colors.charcoal-ink}"
    padding: "10px 20px"
    height: "68px"
  aging-segment-warn:
    backgroundColor: "{colors.aging-warn}"
    textColor: "{colors.charcoal-ink}"
    padding: "10px 20px"
    height: "68px"
  aging-segment-overdue:
    backgroundColor: "{colors.aging-overdue}"
    textColor: "{colors.ledger-white}"
    padding: "10px 20px"
    height: "68px"
---

# Design System: Ledger-X Web

<!-- impeccable:design-map -->
Name: Ledger-X Web
Colors: primary: brand-fill #c2410c; neutral: bahi-paper #faf8f5; semantic: positive #047857; primary: brand #ea580c; primary: brand-deep #9a3412; primary: brand-light #fb923c (+24 more in the sidecar)
Fonts: Mukta (display, headline, title, body); JetBrains Mono (hero-figure, label, amount)
Spacing: xs 4px, sm 8px, md 16px, lg 24px, xl 32px, 2xl 48px
Radius: none 0px, sm 6px, md 8px, lg 12px, xl 16px, full 9999px
North Star: "The Counter Bahi Register"
Rules:
- The Money Color Separation Rule. Emerald (`--positive`) means "money arrived" and nothing else; never reuse it for selection states, active indicators, or generic online badges.
- The Single Brand Hue Rule. In the default Bahi Terracotta system, terracotta orange (`--brand-fill` `#c2410c` / `--brand` `#ea580c`) is the sole chromatic brand hue; never introduce secondary blue, purple, or teal brand accents outside the user-selected alternate themes.
- The Token-Only Enforcement Rule. Every component color must reference a declared CSS custom property (`bg-primary`, `text-positive`, `border-border`, `var(--chart-2)`).
- The Tabular Rupee Rule. Every currency amount on web uses JetBrains Mono with `tabular-nums` and Indian `en-IN` lakh/crore grouping so live credit/payment updates never cause horizontal jitter.
- (+4 more)
Elevation:
- Landing Paper Specimen: .landing-sheet-shadow
- Interactive Card Hover (Light): .card-hover:hover
Don't:
- Don't use emerald (`--positive`) for selected rows, active nav items, online indicators, or generic success badges — emerald strictly means money received.
- Don't paint ordinary receivables brand orange or rose by default; balances stay neutral ink until 60+ days overdue.
- Don't place raw Tailwind color classes (`orange-*`, `emerald-*`, `red-*`, `blue-*`) or hardcoded hex fills in UI components.
- Don't add drop shadows to dark surfaces or place bright white content cards directly on dark backgrounds (the scannable UPI QR frame is the sole white quiet-zone exception).
- Don't place decorative uppercase kickers above `<h1>` or `<h2>` headings, or ship text smaller than `12px` on web.
- Don't hide row actions behind desktop `:hover` states — keep ledger actions reachable on touch and keyboard.
Full: .impeccable/design-full.md (read a section when you need its detail)
