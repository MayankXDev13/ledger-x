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

## Overview

**Creative North Star: "The Counter Bahi Register"**

Ledger-X Web translates the physical Indian shopkeeper's *bahi khata* into a crisp, zero-ambiguity digital ledger shared across the daytime counter and evening desk. Every screen behaves like a ruled account book: one unmistakable hero figure leads the eye, 1px warm stone hairlines organize customer rows and collection slips without decorative bloat, and color carries strict accounting truth rather than marketing flourish.

The visual system defaults to **Bahi Terracotta** (`data-theme="bahi-terracotta"`), pairing warm parchment paper (`#faf8f5`) and crisp ledger sheets (`#ffffff`) on the public `/` landing surface with a charred-stone dark mode (`#0c0a09`) as the authenticated app's default canvas. Both modes enforce WCAG AA contrast across Latin and Devanagari scripts and support four additional user-selectable WCAG-verified palettes (`sindoor-ledger`, `kisan-brass`, `chai-slate`, `midnight-ink`) without altering layout or money semantics. We explicitly reject corporate fintech navy-and-green palettes, SaaS card grids with floating device mockups, and decorative shadows on dark surfaces.

**Key Characteristics:**
- **Single-book ledger discipline:** One primary hero figure (`Total outstanding`) and one primary action per view, framed by continuous 1px hairlines instead of nested cards.
- **Strict money semantics:** Terracotta orange is the sole chromatic brand hue; emerald is reserved exclusively for money received; credit given remains neutral ink; rose flags 60+ day overdue balances and destructive actions.
- **Bilingual Devanagari + tabular precision:** Mukta renders Latin and Devanagari customer names seamlessly alongside JetBrains Mono with tabular numerals (`en-IN` lakh/crore grouping).
- **Counter-ready density:** Touch-safe 44px controls, always-visible row actions, crisp A4 print stylesheets, and calm 150–220ms state transitions that honor `prefers-reduced-motion`.

## Colors

A warm parchment-and-charcoal neutral spine anchored by a single terracotta brand accent and strict, non-overlapping semantic hues for money movement and FIFO aging.

### Primary
- **Bahi Terracotta Fill** (`#c2410c`): Normative primary action fill (`--primary`, `--brand-fill`), light-mode brand text (`--brand-text`), and light-mode focus ring (`--ring`). Carries white labels at 5.2:1 contrast.
- **Bahi Terracotta Identity** (`#ea580c`): Brand mark gradients, active indicators, and selection highlight (`--brand`). Identity and large display use only — never behind small white text.
- **Fired Terracotta Deep** (`#9a3412`): Primary button hover fill and deep gradient stop (`--brand-deep`).
- **Warm Ember Highlight** (`#fb923c`): Brand text, focus rings, and active icons on dark surfaces (`--brand-light`, dark `--brand-text`).
- **Terracotta Wash** (`#ffedd5` light / `#2e180d` dark): Subtle brand tint (`--brand-soft`) for soft badges and selected highlights.

### Neutral
- **Bahi Paper** (`#faf8f5`): Primary light-mode canvas (`--background`) on `.landing-light` and light Bahi Terracotta, evoking unbleached ledger stock. Also serves as primary ink (`--foreground`) on dark surfaces.
- **Ledger White** (`#ffffff`): Crisp sheet and card surface (`--card`, `--popover`) and primary button foreground text.
- **Sidebar Parchment** (`#f5f1eb`): Dedicated desktop sidebar rail (`--sidebar`) in light mode.
- **Warm Stone Secondary & Muted** (`#f3efe9` / `#f2eee8`): Subtle surface fills (`--secondary`, `--muted`) for table headers, interactive counter bars, hover rows, and pill badges.
- **Stone Hairline** (`#e7e1d8`): Structural 1px borders, column dividers, and input strokes (`--border`, `--input`).
- **Charcoal Ink** (`#1c1917`): Primary headlines, customer names, credit-given amounts, and active copy (`--foreground`).
- **Stone Muted Ink** (`#57534e`): Supporting copy, timestamps, labels, and the hatched credit-given chart series (`--muted-foreground`, `--chart-2`).
- **Charred Stone Dark Spine** (`#0c0a09` canvas, `#181412` card, `#241f1c` muted, `#2c2623` hairline, `#a8a29e` muted ink): OLED-friendly dark-mode surface hierarchy (`--background` through `--muted-foreground` under `.dark[data-theme="bahi-terracotta"]`).

### Semantic Money & Aging
- **Payment Emerald** (`#047857` light / `#34d399` dark): Money received (`--positive`, `--chart-1`) — received payment rows, positive `+₹` deltas, settled balances, and payment chart bars. Clears 5.5:1 on white in light mode.
- **Overdue Rose** (`#be123c` light / `#fb7185` dark): 60+ day overdue balances, overdue closing totals, and destructive actions (`--destructive`, `--chart-3`).
- **FIFO Aging Strip Ramp**: 0–30 days fresh linen (`#e8e1d8` light / `#26211e` dark, `--aging-fresh`), 31–60 days muted rose warning (`#df9ca0` light / `#4a232b` dark, `--aging-warn`), and 60+ days overdue crimson (`#b43138` light / `#9f1239` dark, `--aging-overdue`).
- **Chart Amber** (`#b45309` light / `#fbbf24` dark): Fifth chart series accent (`--chart-5`) for secondary analytics breakdowns.

### Theme Palettes
Five WCAG AA verified user-selectable themes are defined in `apps/web/app/globals.css` and booted pre-paint via `APPEARANCE_BOOT_SCRIPT`: **Bahi Terracotta** (default), **Sindoor Ledger** (`#b91c1c`), **Kisan Brass** (`#9a5b00`), **Chai & Slate** (`#0f5e63`), and **Midnight Ink** (`#1d4ed8`). All components bind exclusively to semantic CSS custom properties — raw Tailwind palette utility classes (`orange-*`, `emerald-*`, `red-*`, `blue-*`) are blocked in CI by `scripts/check-web-colors.ts`.

### Named Rules
**The Money Color Separation Rule.** Emerald (`--positive`) means "money arrived" and nothing else; never reuse it for selection states, active indicators, or generic online badges. Credit given stays neutral ink (`--foreground` / `--chart-2`), and balances switch to rose (`--destructive`) only at 60+ days overdue.

**The Single Brand Hue Rule.** In the default Bahi Terracotta system, terracotta orange (`--brand-fill` `#c2410c` / `--brand` `#ea580c`) is the sole chromatic brand hue; never introduce secondary blue, purple, or teal brand accents outside the user-selected alternate themes.

**The Token-Only Enforcement Rule.** Every component color must reference a declared CSS custom property (`bg-primary`, `text-positive`, `border-border`, `var(--chart-2)`). Hardcoded hex values or raw Tailwind color utilities break multi-theme switching and fail CI.

## Typography

**Display Font:** Mukta (subsets: Latin + Devanagari; weights 400, 500, 600, 700; fallback `sans-serif`)
**Body Font:** Mukta (fallback `sans-serif`)
**Label/Mono Font:** JetBrains Mono (fallback `monospace`)

**Character:** Direct, high-legibility Indian humanist sans paired with crisp technical monospace numerals. Mukta ensures customer names written in Devanagari (`राजेश हार्डवेयर`, `प्रिया बेकरी`) share the exact optical rhythm of Latin copy, while JetBrains Mono locks every rupee total, date, and UPI string to unwavering tabular columns.

### Hierarchy
- **Display** (700, `1.875rem` mobile → `2.6rem` desktop, `1.08` line-height, `-0.025em` tracking): Public hero `<h1>`, balanced wrapping (`text-balance`), constrained to `max-w-xl`.
- **Hero Figure** (700, `2.25rem` mobile → `2.75rem` desktop, `1` line-height, `-0.025em` tracking, JetBrains Mono, `tabular-nums`): Single primary ledger total (`Total outstanding`) per view.
- **Headline** (700, `1.5rem` mobile → `1.875rem` desktop, `1.2` line-height, `-0.025em` tracking): Major section `<h2>` headings (`Printable A4 statements & offline Android`, `Your khata never locks you in`).
- **Title** (600–700, `0.9375rem`–`1rem`, `1.4` line-height): Subsection `<h3>` headings, card titles, and truncated single-line customer names in register rows.
- **Body** (400, `0.875rem`–`1rem`, `1.5`–`1.6` line-height): Plain-language shop explanations, capped around 60–70ch (`max-w-xl` / `max-w-2xl`).
- **Label** (500, `0.75rem` / 12px floor, `1.33` line-height, `0.08em` tracking, uppercase JetBrains Mono): Functional ledger figure labels (`Sample shop · Total outstanding`), statement table column headers, and UPI specimen headings — never decorative marketing kickers above `<h1>` or `<h2>` headings.
- **Amount** (700, `0.875rem`–`1.125rem`, `1.25` line-height, JetBrains Mono, `tabular-nums`): Signed `+ ₹` / `− ₹` row entries and right-aligned customer balances formatted via `Intl.NumberFormat("en-IN")`.

### Named Rules
**The Tabular Rupee Rule.** Every currency amount on web uses JetBrains Mono with `tabular-nums` and Indian `en-IN` lakh/crore grouping so live credit/payment updates never cause horizontal jitter.

**The 12px Web Floor Rule.** No web body, caption, table header, or chart axis label drops below `12px` (`text-xs`).

**The Devanagari Safety Rule.** Customer names always render in Mukta (`--font-sans`), never in JetBrains Mono, because monospace lacks Devanagari glyph coverage.

## Layout

Ledger-X Web uses a continuous, hairline-framed 12-column grid (`max-w-6xl` / `1152px` centered container) on the public landing surface and a persistent left sidebar (`256px` expanded / `64px` collapsed) paired with a fixed mobile bottom navigation bar (`64px` + `env(safe-area-inset-bottom)`) in the authenticated app.

- **Grid & Proportions:** Desktop sections split asymmetrically along a 12-column vertical hairline — `8 / 4` (`~66% / 34%`) for the hero header and closing tape register + pinned UPI slip, `7 / 5` for A4 statements + Android offline queue and 6-month flow chart + operational truths, and `6 / 6` for data portability + MCP v2 tool manifest. Below `1024px` (`lg`), zones stack vertically with horizontal `1px` hairline dividers.
- **Spacing Rhythm:** Horizontal container gutters step cleanly across breakpoints (`16px` mobile `px-4`, `24px` tablet `sm:px-6`, `32px` desktop `lg:px-8`). Band padding sits at `28px–48px`, card interior spacing at `16px–24px` (`--card-spacing`), and tappable register rows maintain a `62px` minimum height with `44px` minimum touch targets (`min-h-11`).
- **Print Layout:** `@media print` sets `@page { size: A4; margin: 14mm; }`, hides all navigation chrome (`aside`, `nav`, `header`, `footer`, `.print\:hidden`), and renders `.statement-document` borderless on crisp white (`#fff`) with black ink (`#111`) and repeating `<thead>` headers.

### Named Rules
**The Continuous Hairline Frame Rule.** Sections and columns are structured by shared `1px` horizontal and vertical borders (`--border`) rather than floating cards separated by wide gutters.

## Elevation & Depth

Ledger-X is **flat and hairline-structured by default**. Hierarchy comes from subtle tonal shifts (`--background` → `--card` → `--muted`) and 1px stone borders rather than stacked drop shadows. On light paper surfaces, shadows are reserved strictly for physical paper specimens (like the A4 printable statement sheet) and subtle interactive card hover lift. On dark surfaces, shadows are disabled completely (`box-shadow: none`) so the charred-stone neutral hierarchy stays razor-sharp on budget OLED and LCD screens.

### Shadow Vocabulary
- **Landing Paper Specimen** (`.landing-sheet-shadow`, `box-shadow: 0 1px 2px color-mix(in srgb, var(--foreground) 6%, transparent), 0 12px 28px -16px color-mix(in srgb, var(--foreground) 14%, transparent)`): Grounds the crisp A4 statement preview sheet on warm light Bahi paper; explicitly overridden to `none` in dark mode.
- **Interactive Card Hover (Light)** (`.card-hover:hover`, `box-shadow: 0 10px 25px -14px var(--primary)`): Subtle warm tint lift on interactive dashboard cards in light mode.

### Named Rules
**The Zero Dark Shadow Rule.** Dark surfaces never cast drop shadows; separation relies solely on surface lightness steps (`#0c0a09` → `#181412` → `#241f1c`) and 1px hairlines (`#2c2623`).

## Shapes

A restrained, utilitarian corner language tuned to counter hardware and ruled stationery:

- **Controls (`12px` / `--radius-lg`):** Primary buttons, secondary buttons, text inputs, icon toggles, and inline counter action buttons share a consistent `12px` radius (`--radius: 12px`, Tailwind `rounded-lg` mapped to `--radius-lg: 12px` in `@theme inline`).
- **Cards & Panels (`16px` / `--radius-xl`):** Standalone app cards and dialogs use `16px` corners (`--radius-xl` through `--radius-4xl` all resolve to `16px`).
- **Compact Inner Controls (`6px–8px` / `--radius-sm`, `--radius-md`):** Small inline copy buttons (`rounded-md`, `8px`) and chart bar tops (`3px`).
- **Chips & Pills (`9999px` / `rounded-full`):** Selected row markers, payment method badges (`Cash`, `UPI`), and export format tags (`CSV`, `JSON`).
- **Square Ruled Specimens (`0px`):** Full-width hairline grid cells, the 3-segment FIFO aging strip, and the printable A4 statement sheet (accented with a `2px` charcoal top rule `border-t-2 border-t-foreground`) intentionally stay square to honor physical accounting stationery.

## Components

Every component is utilitarian, direct, and legible at arm's length on a shop counter.

### Buttons
Tactile, unambiguous actions with `44px` minimum touch height (`min-h-11`) on public and mobile controls (`36px` in dense desktop app toolbars).
- **Shape:** Gently rounded control corners (`12px` radius via `--radius-lg`).
- **Primary:** Bahi Terracotta Fill (`#c2410c` / `--primary`) with crisp white text (`#ffffff`), `10px 20px` padding, semibold `14px` label. Hover deepens to Fired Terracotta (`#9a3412` / `--brand-deep`) over `150ms`.
- **Outline / Secondary:** Ledger White (`#ffffff` / `--card`) fill, `1px` Stone Hairline (`#e7e1d8` / `--border`), Charcoal Ink (`#1c1917` / `--foreground`) label; hover shifts fill to Warm Stone Muted (`#f2eee8` / `--muted`).
- **Ghost:** Transparent at rest with `1px` transparent border; hover reveals `--muted` fill.
- **Destructive:** Tinted rose surface (`--destructive/10`) with rose ink (`--destructive`) for subtle row actions, or solid rose (`#be123c`) with white ink for irreversible delete confirmations.
- **Focus & Active:** Visible `2px` focus outline (`outline-ring` with `2px` offset) or `3px` ring (`ring-ring/30`); `1px` downward tactile settle (`translate-y-px`) on press.

### Chips & Badges
Compact pill labels for metadata, payment methods, and selection cues — never used as primary filter controls (filters use underline tabs).
- **Style:** Full pill (`9999px`), `20px` height (`h-5`), `2px 10px` padding, `12px` JetBrains Mono or Mukta medium text, `1px` `--border` hairline over `--muted` (`#f2eee8`) or `--background` (`#faf8f5`).
- **State:** Selected row pill shifts label color to `--brand-text` (`#c2410c` light / `#fb923c` dark); payment methods (`UPI`, `Cash`) stay neutral muted ink.

### Cards / Containers
Clean, single-purpose containers; no card-in-card nesting.
- **Corner Style:** `16px` radius (`--radius-xl`) for app cards; `0px` square hairline-framed cells for the closing tape register and A4 statement sheet.
- **Background:** Crisp Ledger White (`#ffffff` / `--card`) on light surfaces, Charred Card (`#181412`) on dark surfaces.
- **Shadow Strategy:** Flat at rest with `1px` hairline borders; `.landing-sheet-shadow` on the light A4 specimen only; zero shadows on dark surfaces.
- **Internal Padding:** `16px` compact (`p-4`), `24px` standard (`--card-spacing`), `32px` desktop grid panels (`lg:px-8`).

### Inputs / Fields
Calm, high-clarity form fields designed for fast numeric and bilingual entry.
- **Style:** `36px` height (`h-9`), `12px` radius (`--radius-lg`), tinted stone fill (`bg-input/50`), `4px 12px` padding, terracotta text caret (`caret-color: var(--brand-text)`), visible label above every field.
- **Focus:** `1px` `--ring` border plus `3px` focus halo (`ring-ring/30`).
- **Error / Disabled:** `aria-invalid` shifts border and ring to `--destructive`; disabled reduces opacity to `50%`.

### Navigation
- **Public Header (`LandingHeader`):** Sticky `56px` (`h-14`) single-row bar with `1px` bottom hairline, `bg-background/95 backdrop-blur-sm`, `BrandLogo` (`28px`) + `Ledger-X` wordmark left, four desktop anchor links (`Khata`, `UPI Collection`, `A4 Statements`, `Portability`) in `14px` medium muted ink transitioning to foreground on hover, plus `44×44px` theme toggle and `Sign in` ghost action right.
- **App Navigation:** Desktop persistent left sidebar (`256px` / `64px` collapsed) on `--sidebar` parchment with `1px` right hairline; mobile fixed bottom bar (`64px` + `safe-area-bottom`, ≤5 items) marking active routes via `--brand-text`, `aria-current="page"`, and a `4px` dot indicator.
- **Filter Tabs:** `2px` bottom underline tabs (`border-brand-text text-brand-text` active; `border-transparent text-muted-foreground` inactive), minimum `44px` touch height, never filled pills.

### Signature Components: FIFO Aging Strip, Closing Tape Register & UPI Slip
- **3-Bucket FIFO Aging Strip:** Full-width horizontal flex bar (`68px` minimum segment height) split proportionally via CSS `flex-grow` across `0–30 days` (`--aging-fresh`), `31–60 days` (`--aging-warn`), and `60+ days overdue` (`--aging-overdue`). Clicking a segment filters the register and smoothly animates bar proportions over `220ms cubic-bezier(0.22, 1, 0.36, 1)` (disabled under `prefers-reduced-motion`).
- **Closing Tape Customer Register:** Hairline-divided (`divide-y divide-border`) interactive rows (`62px` min height) pairing single-line truncated Latin/Devanagari customer names, exact `Oldest unpaid N days` aging copy, signed `+ ₹` / `− ₹` recent activity, and right-aligned tabular balances (neutral ink `< 60d`, rose `≥ 60d`, emerald `₹0` settled). Paired with an inline counter action strip (`Record ₹1,000 UPI`, `Add ₹1,000 credit`, `Reset`) and an `aria-live="polite"` status region.
- **Pinned Live UPI Slip:** Dedicated right-hand column housing a crisp white-framed `118px` scannable `upi://pay` QR code (`#111111` modules on `#ffffff` even in dark mode for reliable camera scanning), truncated mono URI preview, `44px` copy button with emerald confirmation check, and plain-language manual receipt disclosure.

## Do's and Don'ts

### Do:
- **Do** use semantic CSS tokens (`bg-primary`, `text-positive`, `text-destructive`, `border-border`) so all 5 user-selectable palettes and light/dark modes stay intact.
- **Do** apply JetBrains Mono with `tabular-nums` and `en-IN` currency grouping to every rupee figure, and pair every semantic color with an explicit `+` / `−` sign or plain text label.
- **Do** keep `Total outstanding`, `Oldest unpaid N days`, and `Collection` exact across all web surfaces.
- **Do** preserve `44px` minimum touch targets on public/mobile controls, visible focus outlines (`outline-ring`), and `prefers-reduced-motion` fallbacks for every animation (`fade-up`, `ledger-settle`, aging bar flex transitions).
- **Do** differentiate chart series without color alone — pair hatched neutral bars (`--chart-2`) for credit given against solid emerald bars (`--positive` / `--chart-1`) for payments received, with a text legend and `<figcaption>` summary.
- **Do** render customer names in Mukta (`--font-sans`) so Devanagari script never falls back to mismatched system fonts.

### Don't:
- **Don't** use emerald (`--positive`) for selected rows, active nav items, online indicators, or generic success badges — emerald strictly means money received.
- **Don't** paint ordinary receivables brand orange or rose by default; balances stay neutral ink until 60+ days overdue.
- **Don't** place raw Tailwind color classes (`orange-*`, `emerald-*`, `red-*`, `blue-*`) or hardcoded hex fills in UI components.
- **Don't** add drop shadows to dark surfaces or place bright white content cards directly on dark backgrounds (the scannable UPI QR frame is the sole white quiet-zone exception).
- **Don't** place decorative uppercase kickers above `<h1>` or `<h2>` headings, or ship text smaller than `12px` on web.
- **Don't** hide row actions behind desktop `:hover` states — keep ledger actions reachable on touch and keyboard.
