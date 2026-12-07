# Ledger-X Codebase Bug Audit — 2026-12-07

Full cross-stack security, data-integrity, functional, and UI/accessibility audit of `apps/api`, `apps/web`, `apps/app`, and `scripts/`.

---

## Executive Summary

| Layer | Critical | High | Medium | Low |
| --- | ---: | ---: | ---: | ---: |
| **API (`apps/api`)** | 1 | 7 | 9 | 3 |
| **Web (`apps/web`)** | 2 | 5 | 12 | 3 |
| **Mobile (`apps/app`)** | 3 | 7 | 9 | 3 |
| **Tooling / Cross-Client (`scripts/`, tokens)** | 0 | 2 | 1 | 0 |
| **Total** | **6** | **21** | **31** | **9** |

---

## 1. Critical Bugs (Fix Immediately)

### C1. [API] Soft-deleting a customer leaves their transactions active across metrics, analytics, exports, and transaction routes
- **Files:** `apps/api/src/routes/customers.ts:216-243`, `apps/api/src/routes/dashboard.ts:29-135, 145-220`, `apps/api/src/routes/exports.ts:61-140`, `apps/api/src/routes/transactions.ts:56-179, 267-322`
- **Impact:** Deleting a customer with a ₹10,000 balance leaves ₹10,000 in `GET /dashboard/metrics` (`totalBalance`, `monthlyNet`), displays them as `"Unknown customer"` in `GET /dashboard/analytics` (`topDebtors`, `aging`, `totalReceivables`, `trend`), still returns their entries in `/dashboard/recent-transactions`, still exports them in `transactions.csv` (while omitting them from `customers.csv`), and still permits `GET`/`PUT`/`DELETE` on their transactions.
- **Fix:** Inside a DB transaction in `DELETE /customers/:id`, soft-delete the customer's active transactions alongside the customer (and join `customers` with `isNull(customers.deletedAt)` on aggregate/export queries as defense in depth).

### C2. [Mobile] Offline SQLite queue is neither user-scoped nor cleared on sign-out / account deletion
- **Files:** `apps/app/lib/offline-queue.ts:20-47, 178-181`, `apps/app/lib/session-provider.tsx:52-56, 76-83`, `apps/app/hooks/useDataPortability.ts:41-49`, `apps/app/app/(tabs)/profile.tsx:211-232`
- **Impact:** `ledgerx-offline.db` has no `user_id` column and no `clearQueue()`. If User A signs out or deletes their account and User B signs in on the same device, User A's pending offline writes replay under User B's Bearer token (corrupting User B's ledger), and User A's `synced`/`pending` rows appear in User B's screens.
- **Fix:** Add `user_id` scoping to `offline_queue` and clear/purge queued data on sign-out, account deletion, and anonymous transitions.

### C3. [Mobile] Synced `offline_queue` rows are never pruned — double-counting balances and resurrecting deleted transactions
- **Files:** `apps/app/lib/queue-core.ts:186-200, 247-253`, `apps/app/lib/offline-queue.ts:123-129, 150-154`, `apps/app/app/customers/details.tsx:39, 78-100, 175-188`, `apps/app/app/(tabs)/ledger.tsx:82-89, 97-115, 199-204`
- **Impact:** `entriesNotIn()` compares ALL local queue items (including already-`synced` ones) against only currently loaded server rows (page 1 = 10 items in `details.tsx`; top 5 in `ledger.tsx`). Every synced transaction older than the 10th gets double-counted in customer totals and prepended to the top of the list; any locally-created transaction deleted on the server is permanently resurrected in the UI.
- **Fix:** Only merge `status === "pending"` (and optionally unsynced `failed`) items into UI projections, and prune `synced` rows after query invalidation/refetch.

### C4. [Mobile] iOS App Lock auto-lock bypass (`inactive` overwrites `backgroundedAt` on resume)
- **Files:** `apps/app/components/AppLockGate.tsx:108-129`
- **Impact:** On iOS, resuming from background fires `background` → `inactive` → `active`. Treating `inactive` identically to `background` overwrites `backgroundedAt.current = Date.now()` right before `active` fires, so `Date.now() - bgAt` is ~5ms (`< 60_000`) and auto-lock never triggers on resume (especially when offline).
- **Fix:** Only record `backgroundedAt` when transitioning into `"background"` (or only when `backgroundedAt.current === null`).

### C5. [Web & Mobile] Negative (advance/payable) balances lose their minus sign and directional labels
- **Files:**
  - Web: `apps/web/lib/format.ts:7-13`, `apps/web/app/(app)/customers/statement/StatementView.tsx:284, 302, 359`, `apps/web/components/customers/CustomerCard.tsx:27, 55-75`, `apps/web/app/(app)/dashboard/page.tsx:370, 404, 414-454` vs `942`, `apps/web/app/(app)/customers/detail/CustomerDetailView.tsx:208-211`, `apps/web/components/transactions/TransactionItem.tsx:96-111`
  - Mobile: `apps/app/components/MoneyText.tsx:34-55`, `apps/app/app/(tabs)/home.tsx:148, 238-245, 275-277`, `apps/app/app/customers/details.tsx:254-267, 317-330, 645-647`
- **Impact:** Both `formatCurrency()` (web) and `MoneyText` (mobile) wrap amounts in `Math.abs()`. Printable statements show `-500` as `₹500` with no sign or Payable/Receivable indicator; `CustomerCard` shows negative/payable customers as **"Settled"**; mobile Customer Details displays `+₹500` and `-₹500` identically; Dashboard desktop `monthlyNet` arrows contradict the 12-Month Breakdown modal.

### C6. [Web] Mobile fixed CTA bar (`z-40`) completely covers `MobileBottomNav` (`z-30`)
- **Files:** `apps/web/components/MobileBottomNav.tsx:64`, `apps/web/app/(app)/customers/page.tsx:112-124`, `apps/web/app/(app)/customers/detail/CustomerDetailView.tsx:358-366`, `apps/web/app/(app)/dashboard/page.tsx:309`
- **Impact:** On `< 1024px` viewports, visiting `/customers` or `/customers/detail` renders the fixed `bottom-0 z-40` CTA bar directly on top of the `z-30` bottom nav, making Dashboard/Customers/Collection/Account completely unreachable.

---

## 2. High Severity Bugs

### API (`apps/api`)
1. **`isUniqueViolation()` broken under Drizzle v0.45 (`DrizzleQueryError`)** — `apps/api/src/lib/errors.ts:29-36` checks `error.code === "23505"` instead of `error.cause?.code === "23505"`. Breaks idempotent offline replays (`customers.ts:142`, `transactions.ts:243`) and concurrent default-book creation (`books.ts:38-40`) with 500s.
2. **`DELETE /sample-data` wipes real (`isSample: false`) transactions via `ON DELETE CASCADE`** — `apps/api/src/routes/sample-data.ts:88-112`, `apps/api/src/db/schema.ts:240-244`, `apps/api/src/routes/transactions.ts:210-237`. Also `DELETE /sample-data` returns 403 if the `sample_data` flag is later disabled, stranding existing sample rows.
3. **Date-only `end` / `to` params exclude the entire end date** — `apps/api/src/routes/transactions.ts:84-86`, `apps/api/src/routes/statements.ts:58-59, 83`, `apps/api/src/routes/audit-logs.ts:18`. `new Date("2026-02-28")` parses as `00:00:00.000Z`, dropping every transaction made on that day (affecting both Web and Mobile statements).
4. **Production `wrangler.jsonc` trusts `http://localhost:3000` (first) & `exp://`, and `/api/auth/redirect/google` defaults `callbackURL` to `trustedOrigins[0]`** — `apps/api/wrangler.jsonc:24-27`, `apps/api/src/app.ts:94-96`. Unqualified OAuth redirects send `#token=...` to `http://localhost:3000` instead of `WEB_APP_URL`.
5. **Feature flags fail OPEN on DB read errors** — `apps/api/src/lib/feature-flags.ts:46-51`, `apps/api/src/routes/account.ts:63-84`. A transient DB error during `readFeatureFlags` enables disabled/unseeded destructive flags (`account_deletion`, `sample_data`).
6. **Missing UUID validation on `:id` / `?customerId=` causes unhandled Postgres `22P02` 500s** — `customers.ts:75,171,217`, `transactions.ts:57,156,268,301`, `statements.ts:16`, `audit-logs.ts:34`, `exports.ts:64`.
7. **`auditQuerySchema` omits date validation on `from`/`to`** — `apps/api/src/validators.ts:39-44`, `apps/api/src/routes/audit-logs.ts:17-18`. Invalid date strings trigger 500 `RangeError`.

### Web (`apps/web`)
8. **`formatApiError()` strips `details` and `status` from every `ApiError`** — `apps/web/lib/api-error.ts:28-48`, `apps/web/lib/api.ts:26-29`. `toApiError()` lacks `if (error instanceof ApiError) return error;`, discarding server validation field details on every failed request.
9. **Statement `periodLabel` shifts back 1 day west of UTC & crashes on malformed query dates** — `apps/web/app/(app)/customers/statement/StatementView.tsx:44-83, 144-187`.
10. **Dashboard 12-Month Trend `monthLabel()` shifts every month backward by 1 month west of UTC** — `apps/web/app/(app)/dashboard/page.tsx:99-107` (ignores the UTC-safe `formatMonthLabel()` already in `apps/web/lib/format.ts:34-39`).
11. **Failed queries silently render false financial states** — `CustomerDetailView.tsx:88-101, 178-192` shows `"₹0 All settled"` / `"No transactions yet"` / `"Customer not found"` on API error; `StatementView.tsx:257-262` shows `"No statement available"`; `dashboard/page.tsx:1070-1107` shows `₹0` aging.
12. **Auth session lifecycle flaws** — `apps/web/lib/api.ts:26-29`, `apps/web/lib/auth.ts:71-83`, `apps/web/hooks/useAuth.ts:13-75`. No 401 expiry redirect, dead token stays in `localStorage`, `logout()` skips `authClient.signOut()` (cookie sessions persist across logout), and non-centralized `useAuth` triggers 3–4 duplicate auth checks per page.

### Mobile (`apps/app`)
13. **Offline-created customers cannot be opened or receive transactions** — `apps/app/app/customers/details.tsx:55, 62, 203-215`, `apps/app/components/QuickEntryModal.tsx:49-51`, `apps/app/app/(tabs)/ledger.tsx:76-80`.
14. **`useConnectivity()` never subscribes to `Network.addNetworkStateListener`** — `apps/app/hooks/useConnectivity.ts:19-49`. Foreground network recovery never triggers offline queue replay until app background/resume.
15. **`OfflineQueueProvider` replays unauthenticated above `AuthGuard`, and `classifyFailure(401)` marks writes permanently `failed`** — `apps/app/app/_layout.tsx:52-56`, `apps/app/lib/queue-core.ts:46-52`.
16. **`queueTransaction` leaves ghost entries on permanent 4xx rejection and double-counts totals on transient failure** — `apps/app/hooks/useOfflineQueue.tsx:229-295, 309-315`.
17. **`AppLockGate` re-locks on every foreground resume & loops on iOS biometrics** — `apps/app/components/AppLockGate.tsx:68-89`, `apps/app/lib/session-provider.tsx:47-51, 97-110` (every resume recreates the `session` object reference, re-triggering `evaluate()` → `setLocked(true)`).
18. **Cold-starting offline redirects signed-in users to `/auth/login`** — `apps/app/lib/session-provider.tsx:44-64`, `apps/app/lib/auth-session.ts:95-144` (user profile isn't persisted locally, so `"unreachable"` leaves `user = null`).
19. **Failed `signOut()` leaves app half-signed-out with spinner stuck forever** — `apps/app/lib/auth-session.ts:156-162`, `apps/app/app/(tabs)/profile.tsx:227-232`.
20. **`SettingsProvider` queries `/settings` unauthenticated and stays errored after login** — `apps/app/lib/settings-provider.tsx:27-33`, `apps/app/app/_layout.tsx:52-56`.
21. **`usePressable()` passes Reanimated animated style to plain `<Pressable>` and shares one instance across entire lists** — `apps/app/lib/press-feedback.tsx:28-68`, `home.tsx:87`, `ledger.tsx:52`, `customers.tsx:29`, `collection.tsx:57`.

### Tooling / Design System (`scripts/`)
22. **`scripts/check-contrast.ts` never checks dark mode** — `scripts/check-contrast.ts:122`. `css.indexOf(".dark")` matches `@custom-variant dark (&:is(.dark *));` on `globals.css:5` instead of `.dark {` on line 110, parses `@theme inline`, finds no tokens, and silently falls back to `:root` (light mode).
23. **`scripts/check-contrast.ts` `oklchToRgb()` skips sRGB gamma encoding** — `scripts/check-contrast.ts:48-72`. Linear sRGB values are treated as gamma-encoded sRGB and expanded a second time by `^2.4` in `relativeLuminance()`, massively inflating contrast ratios (e.g. reporting `17.41:1` for muted text that is actually `~5.5:1`) and masking real contrast failures.

---

## 3. Medium & Low Severity Bugs

### API
- **M1.** No upper bound on `amount` (32-bit Postgres `INT4` max `2,147,483,647` crashes with `22003` 500), `page` offset overflow, or string length limits (`apps/api/src/validators.ts:5-37, 42, 52`).
- **M2.** CSV formula injection (`=`, `+`, `-`, `@`) unescaped in `apps/api/src/lib/csv.ts:11-21`.
- **M3.** `POST /auth/logout` swallows `signOut` errors and returns 200, and double-writes `auth.logout` audit logs on success (`apps/api/src/routes/auth.ts:27-46`, `better-auth.ts:110-119`).
- **M4.** `verifyToken` catches DB errors as `401 Invalid token` and ignores parsed `_token` (`apps/api/src/lib/auth.ts:9-30`).
- **M5.** `/api/auth/redirect/google` flattens multiple `Set-Cookie` headers and mishandles non-2xx Better Auth JSON responses; `better-auth.ts:122-125` `trustedOrigins` diverges from `auth-redirects.ts:8-13` (`apps/api/src/app.ts:117-128`).
- **M6.** Date-filtered `GET /transactions/customers/:id/transactions` computes `runningBalance` without prior opening balance and executes 4 non-transactional queries (`apps/api/src/routes/transactions.ts:74-129`).
- **M7.** Non-atomic multi-statement writes and unbounded duplicate seeding in `/sample-data` (`apps/api/src/routes/sample-data.ts:28-74, 97-112`).
- **M8.** Audit log IP reads spoofable `X-Forwarded-For` before `CF-Connecting-IP` (`apps/api/src/lib/audit.ts:43`), and `DELETE /customers/:id` + all transaction writes never call `writeAudit`.
- **M9.** `withDb` `finally` does not `.catch()` `client.end()`, causing unhandled rejections / masked errors (`apps/api/src/db/index.ts:38-46`).
- **L1.** OpenAPI spec/handler drift (`errorCallbackURL`, `?customerId`, 403/404 flag responses, UUID/date formats) (`apps/api/scripts/openapi/operations.ts`).
- **L2.** Missing `Cache-Control: no-store` on `/exports/*`, `/account/export`, `/audit-logs/*`, `/settings/*`, `/books/*`, `/auth/me`, and OAuth `#token=` 302 (`apps/api/src/app.ts:78-86, 147-166`).
- **L3.** `validationResponse` drops root-level Zod `formErrors` (e.g., invalid JSON body returns `details: {}`) (`apps/api/src/lib/errors.ts:19-27`).

### Web
- **M10.** `useUpdateCustomer` / `useDeleteCustomer` miss invalidations for `dashboardKeys`, `collectionKeys`, `statementKeys`, `customerKeys.balances()`, `transactionKeys` (`apps/web/hooks/useCustomers.ts:65-98`).
- **M11.** Cross-origin CSV downloads lose server filenames because `Content-Disposition` is missing from `exposeHeaders` (`apps/api/src/app.ts:51`, `apps/web/lib/api.ts:123-127`).
- **M12.** Feature-flag mismatches: `customers/page.tsx:22-25` gates `/collection` on `upi_collection`; `collection/page.tsx:260-271` links to hidden UPI settings when `upi_collection` is off.
- **M13.** Settings "Open collection view" `<Button>` inside `<form>` lacks `type="button"` (submits `PUT /settings`) and nests `<button>` inside `<a>` (`apps/web/app/(app)/settings/page.tsx:316-320`).
- **M14.** Generic UPI QR on Collection page encodes sum of all customers' receivables (`am=<total>.00`) instead of omitting `am` (`apps/web/app/(app)/collection/page.tsx:124-131, 447-476`).
- **M15.** Dashboard "By Type" chart tooltip never renders `labelFormatter` (customer name + timestamp) (`apps/web/app/(app)/dashboard/page.tsx:649-670`, `components/ui/chart.tsx:189, 250`).
- **M16.** Hydration mismatch on `/login?error=...` under SSR (`apps/web/app/login/page.tsx:19-32`).
- **M17.** `CustomerDialog` and `TransactionDialog` retain stale `submitError` (and `selectedCustomerId`) across close/reopen (`CustomerDialog.tsx:34, 62-68`, `TransactionDialog.tsx:63-64, 131-147`).
- **M18.** `CustomerDetailView` shows "No transactions yet — Add First Transaction" when search/type filter matches 0 rows (`CustomerDetailView.tsx:136-143, 318-327`).
- **M19.** WCAG contrast & CSS bugs: `EmptyTransactions.tsx:37` (`text-slate-900` on `bg-gradient-brand` ~2.2:1); `TransactionDialog.tsx:380` (`text-white` on dark `--positive` `#34d399` = 1.92:1); `AppSidebar.tsx:122, 184` (`text-primary` `#c2410c` on dark sidebar = 3.26:1); `dashboard/page.tsx:692-694, 741-744` (`backgroundColor` given `repeating-linear-gradient`); `globals.css:174-180` (invisible white-on-white scrollbar in light mode).
- **M20.** Multi-page statement print clipped by `h-screen` flex wrapper (`apps/web/app/(app)/layout.tsx:8`, `apps/web/app/globals.css:242-266`).
- **M21.** `AppSidebar` profile button `onFocus` + `onClick` conflict blocks opening sign-out card (`apps/web/components/AppSidebar.tsx:244-256`).
- **L4.** `OnboardingFlow` cannot be dismissed if `PUT /settings` fails (`apps/web/components/onboarding/OnboardingFlow.tsx:63-80`).
- **L5.** Invalid CSS in `.glow-primary` (`var(--primary, ...) / 20%`) (`apps/web/app/globals.css:200-202`).
- **L6.** Customer validation accepts whitespace names & digitless phones (`apps/web/lib/validation.ts:7-8`); `useCustomers`/`useSettings` drop `formatApiError` field details.

### Mobile & Cross-Client
- **M22.** 60-day overdue boundary mismatch: `apps/web/lib/money.ts:60` marks `ageDays >= 60` as danger/overdue, while `apps/api/src/lib/receivables.ts:111-112` and `apps/app/lib/aging.ts:11-12` put `60` into `"31-60"` (`> 60` for `"60+"`).
- **M23.** `createReplayGuard()` microtask race can hang a coalesced follow-up `sync()` (`apps/app/lib/queue-core.ts:120-160`).
- **M24.** Pending offline transactions in `CustomerDetailsScreen` can be tapped to edit/delete directly against the server (`apps/app/app/customers/details.tsx:175-188, 537-570`).
- **M25.** `SessionProvider.refresh()` doesn't clear TanStack Query cache on `anonymous` (`apps/app/lib/session-provider.tsx:52-56`).
- **M26.** `AppLockGate` doesn't sync `lockOn`/`bioAvailable` after toggling in Profile, and lockout cooldown timer never ticks (`apps/app/components/AppLockGate.tsx:57-89, 174-175`).
- **M27.** Session bearer token stored in plaintext `AsyncStorage` instead of `SecureStore` (`apps/app/lib/auth-session.ts:13-16, 41-48`).
- **M28.** `CollectionScreen` retains zero/negative offline balances and builds invalid UPI URIs (`am=0.00` or negative) (`apps/app/app/(tabs)/collection.tsx:250-286`, `apps/app/lib/upi.ts:26-28`).
- **M29.** `DATE_FILTER_PRESETS` has a 0ms "Today" window and freezes ranges at module load (`apps/app/types/database.ts:283-305`).
- **M30.** `EditTransactionModal` cannot clear an existing note (`note || undefined`), `useUpdateCustomer`/`useDeleteCustomer` miss invalidations, and several modals have unhandled mutation rejections (`details.tsx:541-570`, `OnboardingDialog.tsx:50-68`, `edit.tsx:101-111`).
- **M31.** `CustomerDetailsScreen` fake bottom tab bar omits `Collection` and hijacks Back to `/(tabs)/customers` (`details.tsx:282-289, 477-534`); `ScreenContainer` double-applies safe-area insets (`ScreenContainer.tsx:37-71`); unbuilt/off-token styles (`Button.tsx:28` `active:bg-brand-deep`, `OnboardingDialog.tsx:167` `text-black` on `#C2410C`).
- **L7.** Statement PDF share keeps random temp UUID filename instead of `statementFileName(...)` (`apps/app/app/customers/statement.tsx:84-96`).
- **L8.** SMS deep link lacks `.catch()` and iOS `&body=` separator (`apps/app/app/customers/details.tsx:155-160`).
- **L9.** `apps/app/app.json` configures no `icon`, `splash`, or `android.adaptiveIcon`, and brand name varies (`"LedgerX"` vs `"Ledger-X"`).
