# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Indian small-shop owners (kirana stores, hardware shops, local traders, and service shops) who extend daily credit (*udhar*) to regular customers. They have mixed digital fluency, low tolerance for accounting jargon, and work primarily at a shop counter on modest Android phones in patchy networks, reviewing statements and analytics on desktop in the evening.

## Product Purpose

Ledger-X is a public digital *khata* (credit ledger) that replaces paper notebooks and loose slips. Shopkeepers record credit given and payments received per customer, see who owes what at a glance, collect via UPI QR/links, print or share customer PDF statements, and retain full ownership of their records. Success on the public landing page means a shop owner immediately understands how Ledger-X replaces their paper khata and opens the web app via Google sign-in or downloads the Android APK.

## Positioning

A focused, single-book shop khata shared in lockstep across web and Android on one API: offline-capable mobile entry with exact-once sync, unambiguous money semantics (credit given vs. payment received vs. overdue aging), one-click printable/shareable customer PDF statements, per-customer `upi://pay` QR collection with FIFO aging, zero lock-in (CSV export, full JSON archive, self-serve account deletion), and an authenticated MCP v2 server for programmatic access.

## Operating Context

- **Counter workflow (mobile):** One-handed entry on Android in daylight or low light, intermittent connectivity, offline write queue surviving restarts, device-local PIN/biometric app lock with app-switcher masking.
- **Evening review (web):** Desktop and mobile browser access for 12-month credit vs. payment analytics, top debtors, receivables aging, printable A4 customer statements, and UPI collection follow-up.
- **Locale & script:** Indian Rupees (`₹`, `en-IN` lakh/crore grouping) and customer names frequently written in Latin or Devanagari script.
- **Routing:** `/` serves the public landing page for signed-out visitors; signed-in users continue to land on `/dashboard` (`LANDING_ROUTE`). Auth is Google-only via `/login`.

## Capabilities and Constraints

- **Confirmed shipped capabilities:**
  - Single default book per account, server-resolved.
  - Credit and payment recording with optional payment method (`Cash`, `UPI`, `Other`).
  - Per-customer UPI collection view with FIFO aging ("Oldest unpaid N days") and `upi://pay` QR/link generation (payments recorded manually upon receipt).
  - Printable/shareable customer statements (A4 PDF on web, shared PDF on mobile).
  - Dashboard analytics: 12-month credit vs. paid trend, top debtors, and receivables aging.
  - Android app with offline write queue and local PIN/biometric app lock (release APKs built via GitHub Releases at `https://github.com/MayankXDev13/ledger-x/releases`).
  - First-run onboarding with clearly labelled sample rows excluded from exports.
  - Data portability: CSV exports, full JSON archive, self-serve account deletion with audit retention.
  - Authenticated MCP v2 server (`/mcp`) with OAuth 2.1 discovery and scoped read/write tools.
- **Technical constraints:**
  - Next.js 16 App Router (`apps/web`), Tailwind CSS v4, shadcn/radix, static export compatible (`PAGES_EXPORT=1` for Cloudflare Pages).
  - CI enforces strict token usage (`scripts/check-web-colors.ts` — no raw Tailwind palette classes like `blue-*`, `orange-*`, `emerald-*`, `red-*`; `scripts/check-web-tokens.ts` — every referenced CSS custom property and custom utility must be declared).
  - Established terminology: `"Total outstanding"`, `"Oldest unpaid N days"`, `"Collection"`.

## Brand Commitments

- **Name:** Ledger-X
- **Tone:** Plain, practical, counter-first ("Built for the counter, not the boardroom"). Honest capability labels without corporate sales-funnel language, hype, or vanity metrics.
- **Visual identity (established in `design-system/ledger-x/MASTER.md` and `apps/web/app/globals.css`):** Brand orange (`#EA580C` / `#C2410C` / `#9A3412`) is the sole chromatic brand hue; emerald (`#047857` / `#34D399`) is strictly reserved for money received; credit given uses neutral ink; rose (`#BE123C` / `#FB7185`) marks 60+ day overdue and destructive actions. Mukta (Latin + Devanagari) + JetBrains Mono with tabular numerals. Existing `BrandLogo` vector marks and 5 WCAG-verified user-selectable palettes (defaulting to Bahi Terracotta).

## Evidence on Hand

- **Verified product capabilities:** Documented across `README.md`, `docs/*.md`, and shipped web/mobile/API code.
- **Android APK distribution:** Published via GitHub Actions workflow `.github/workflows/android-apk.yml` to `https://github.com/MayankXDev13/ledger-x/releases`.
- **Demonstration data:** Clearly labelled synthetic sample ledger entries (e.g., realistic shop customer names in Latin and Devanagari, `₹` amounts, aging strips, UPI QR preview) are used to demonstrate the product; no real customer testimonials, user counts, revenue claims, or unverified benchmarks exist and none may be fabricated.

## Product Principles

1. **Money direction is never ambiguous:** Sign, label, position, and semantic color always separate credit given, payment received, and overdue balances.
2. **Built for the counter, not an accountant:** Plain language, fast scanning, and real shop workflows ahead of financial jargon.
3. **Prove through the ledger itself:** Show actual khata mechanics (entries, balances, aging, UPI QR, statements) rather than generic SaaS claims.
4. **Own your books:** Offline resilience on mobile and full export/delete portability on web are core trust guarantees, not footnotes.
5. **No invented proof:** Only verified shipped capabilities and clearly labelled synthetic sample data appear on public surfaces.

## Accessibility & Inclusion

- WCAG AA contrast minimums: >= 4.5:1 body text, >= 3:1 large text and non-text UI across both light and dark modes.
- Full Devanagari script support for customer names alongside Latin copy.
- Tabular numerals (`tabular-nums`) for all currency figures; minimum 12px text on web.
- Touch targets >= 44px on mobile web, visible focus rings, keyboard navigation, and `prefers-reduced-motion` support.
