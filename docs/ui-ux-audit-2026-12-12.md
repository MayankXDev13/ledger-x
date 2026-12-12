# Ledger-X UI and UX audit

12 December 2026 · Revision `4827f59` · Web and Android

## Implementation update

All 15 findings below have code changes in the working tree. The original audit describes revision `4827f59`. Its screenshots and source line numbers refer to that baseline.

**Collection accuracy.** With a ₹500 advance, queued credits of ₹200 and ₹500 produce no amount-specific QR. A ₹700 credit produces a ₹200 request. When the opening balance is unknown, the app withholds the pending amount until sync. The [projection tests](../apps/app/lib/balance-projection.test.ts) cover all three amounts and the [cache tests](../packages/ledger-cache/index.test.ts) cover replay.

| Findings | Changes and verification |
|---|---|
| 01–03 | [To collect, advances and net](ui-ux-2026-12-12/after/mixed.png) use a single signed balance snapshot. [Failed reads](ui-ux-2026-12-12/after/faildetail.png) offer retry. A positive-only fallback leaves missing customers unclassified. |
| 04–05 | [Removal](ui-ux-2026-12-12/after/delete.png) shows the customer, phone, entry count, balance and export option. Tested duplicate names, cancellation, a failed delete and retry with synthetic records. |
| 06–08 | [Short payment dialogs](ui-ux-2026-12-12/after/tiny.png) scroll to both actions. [Dashboard](ui-ux-2026-12-12/after/dashboard-1440light.png) opens creation directly. Tested the fixed add action with zero and 45 customers and removed sample data with creation disabled. |
| 09–10 | [Search](ui-ux-2026-12-12/after/history.png) found a methodless payment on page two. [Offline submission](ui-ux-2026-12-12/after/offline.png) sent no request. Retrying an unconfirmed save reused its ID while the dialog stayed open. Durable offline entry is available on Android only. |
| 11–12 | [Transaction rows](ui-ux-2026-12-12/after/rows-320light.png) give notes their own line. [Narrow statements](ui-ux-2026-12-12/after/stmt-table.png) show the amount and running balance. Print emulation retained the table. |
| 13–15 | Tested arrow-key selection and both color themes. Checked [settings tabs](ui-ux-2026-12-12/after/settings-320light.png), [sign-in](ui-ux-2026-12-12/after/login-320light.png) and [onboarding progress](ui-ux-2026-12-12/after/new320.png) at 320 px. |

**Checks after fixes.** All 367 automated tests passed. The production web build, workspace type checks and visual token checks passed. Lint reported 11 warnings in unchanged files and no errors. Axe reported no violations for the WCAG 2.0 and 2.1 A/AA tags across 32 sampled Chrome states. This covers seven routes at 1440 × 900 in both themes, 320 × 640 in light mode and 360 × 800 in dark mode, plus payment dialogs and scrolled transaction lists at the two narrow sizes.

**Limits.** Web checks used a local mock API. They verify the requests sent, without proving persistence against a live backend. Android checks covered source, types and automated logic tests. No Android emulator was available to verify the device keyboard, TalkBack, CSV sharing or end-to-end offline replay.

## Original findings

**Fix collection accuracy first.** The Android collection logic can ask a customer for money while the shop still owes them an advance. On web, a failed request can mark every customer settled. Both problems put a shopkeeper at risk of acting on the wrong balance.

The visual foundation is worth keeping. The [desktop statement](ui-ux-2026-12-12/statement-1440light.png) aligns amounts for comparison and names the direction of the closing balance. The [mobile web dashboard](ui-ux-2026-12-12/mixed-dashboard.png) puts payment and credit actions beside the main number. The largest design gain would come from giving that number a consistent meaning and making the actions dependable on small screens.

| Priority | Findings | Recommended sequence |
|---|---|---|
| P0 · Can request money incorrectly | 01 | Guard the Android QR amount before release. |
| P1 · Risks a wrong ledger decision or blocks a core task | 02–07 | Fix balances, deletion, identity, payment entry and sample cleanup next. |
| P2 · Creates recurring friction or an accessibility barrier | 08–14 | Improve navigation, payment history, offline feedback and small-screen layouts. |
| P3 · First impression | 15 | Clarify sign-in and onboarding. |

## P0 · Collection accuracy

### 01 · Android can request payment against an advance

**Isolated logic test.** A customer had paid ₹500 in advance. With a ₹200 credit queued, the signed balance was −₹300. The collection code produced a pending row for **₹200** and the UPI builder included `am=200.00`. No payment was initiated.

The API sends only positive balances to Collection. Android treats an existing customer missing from that list as starting at zero, then offers a QR for the queued credit. Home also adds the entire queue to a total that excludes advances. For example, a ₹200 payment from a settled customer can reduce the displayed ₹700 owed by someone else to ₹500.

**Fix and verify.** Start with each customer's signed balance, apply their pending entries once, then sum only positive results. If the starting balance is unknown, show “Balance needs sync” and withhold the amount-specific QR. Test ₹500 in advance with ₹200, ₹500 and ₹700 of queued credit. Only the last case should offer a QR, for ₹200. Repeat after sync and confirm Home, Customers and Collection agree.

[API balance map and positive-only collection](../apps/api/src/lib/receivables.ts#L214) · [Android merge](../apps/app/app/(tabs)/collection.tsx#L236) · [QR action](../apps/app/app/(tabs)/collection.tsx#L326) · [UPI amount](../apps/app/app/(tabs)/collection.tsx#L109) · [Home total](../apps/app/app/(tabs)/home.tsx#L143)

## P1 · Financial trust and task completion

### 02 · Missing data looks like a settled account

**Web reproduced, Android source reviewed.** With the customer directory available and balance and collection requests returning 503, [all six customers appeared settled](ui-ux-2026-12-12/faillist.png). Four normally owed money. When transaction history failed, the [customer header](ui-ux-2026-12-12/faildetail.png) showed a green “Settled” badge, “Balance unavailable” and ₹0 totals together. The retry prompt was below the fold. Android's directory also defaults a missing balance to zero.

**Fix and verify.** Give loading, unavailable, stale and confirmed-zero balances distinct states. Use one state for the badge, amount and totals. Show retry beside the balance. Test delayed and failed reads, including the case where only the positive-only collection fallback succeeds. An absent customer could have an advance. Show “Settled” only after confirming zero.

[Web list](../apps/web/app/(app)/customers/page.tsx#L21) · [Card](../apps/web/components/customers/CustomerCard.tsx#L26) · [Detail totals](../apps/web/app/(app)/customers/detail/CustomerDetailView.tsx#L120) · [Android list](../apps/app/app/(tabs)/customers.tsx#L116)

### 03 · “Total outstanding” has two values for the same book

**Web reproduced with mixed balances.** [One customer owes ₹700 and another has ₹200 in advance](ui-ux-2026-12-12/mixed-customers.png). The [dashboard shows ₹500](ui-ux-2026-12-12/mixed-dashboard.png) and [Collection shows ₹700](ui-ux-2026-12-12/mixed-collection.png) under the same heading. The dashboard subtracts advances across customers. Collection counts only money still collectible. The [desktop dashboard](ui-ux-2026-12-12/dashboard-1440light.png) also uses a green upward arrow for positive debt without comparing two periods.

**Fix and verify.** Use ₹700 for “To collect” everywhere, show ₹200 as “Customer advances” and label ₹500 “Net balance.” Android Home already separates net and outstanding. Reserve trend arrows for actual changes over time. Check a book where advances exceed debts and one where net is zero but a customer still owes money.

[Dashboard](../apps/web/app/(app)/dashboard/page.tsx#L360) · [Net calculation](../apps/api/src/routes/dashboard.ts#L104) · [Collection](../apps/web/app/(app)/collection/page.tsx#L212)

### 04 · Customer deletion promises a recovery path users cannot access

**Web reproduced, API and Android source reviewed.** The [web dialog](ui-ux-2026-12-12/delete.png) says transactions remain intact and the customer can be restored. The API marks both the customer and their transactions deleted. They disappear from active records and CSV exports. Neither client exposes restore. Android describes permanent deletion. Database retention and in-app recovery are different promises.

**Fix and verify.** Use the same wording on both platforms. For example, “Remove Sunita Devi and 2 entries from your active ledger? This changes your totals. You can’t undo this in the app.” Show the phone suffix and balance, offer export before confirmation, and keep Cancel prominent. Test dismissal, a failed delete and a successful delete in a disposable book.

[Web dialog](../apps/web/components/customers/DeleteCustomerDialog.tsx#L40) · [Android confirmation](../apps/app/app/customers/edit.tsx#L223) · [API cascade](../apps/api/src/routes/customers.ts#L182) · [CSV exclusions](../apps/api/src/routes/exports.ts#L73)

### 05 · A payment can go to the wrong namesake

**Web reproduced, Android source reviewed.** With two customers named Sunita Devi and distinct phone numbers, the web payment picker exposed two identical “Sunita Devi” options. Customer cards omit phone numbers and the delete dialog repeats only the name. Android quick entry displays the phone visually, but its explicit accessibility label contains only the name.

**Fix and verify.** Include a phone suffix in results, the selected account, accessible names and destructive prompts. Keep the selected identity visible through submission. Test matching names, long names and a changed search after selection. A keyboard or screen-reader user should be able to pick the intended account without guessing.

[Web picker](../apps/web/components/transactions/TransactionDialog.tsx#L192) · [Customer card](../apps/web/components/customers/CustomerCard.tsx#L48) · [Android picker](../apps/app/components/QuickEntryModal.tsx#L145)

### 06 · Quick entry can put the submit button outside the viewport

**Web measured.** At 360 × 800, [Record Payment and Cancel](ui-ux-2026-12-12/quick-360dark.png) measured 22 px high, half the [44 px project target](../design-system/ledger-x/MASTER.md#L176). At 360 × 480 the [submit button started at y = 483](ui-ux-2026-12-12/tiny.png). Scrolling over the dialog did not move it. The centered dialog has no internal scroll area. The short viewport tests constrained height, without simulating a real phone keyboard.

**Fix and verify.** Cap the dialog at the available dynamic viewport height, allow the fields to scroll and keep a 44 px minimum on both footer buttons. Check 360 × 480, landscape, validation errors, zoom and an open Android keyboard. The amount, errors, save and cancel must remain reachable.

[Dialog positioning](../apps/web/components/ui/dialog.tsx#L50) · [Transaction footer](../apps/web/components/transactions/TransactionDialog.tsx#L366)

### 07 · Sample balances can remain in live totals after cleanup disappears

**Source reviewed.** The supplied seed adds ₹1,20,000 of credit and ₹30,000 of payments. The resulting ₹90,000 is included in displayed totals by design, while CSV exports exclude it. Names start with “Sample,” but the aggregate has no warning. Switching off sample creation hides removal on both clients, even though the API still permits cleanup.

**Fix and verify.** Explain the effect before loading examples. While samples exist, label affected totals and keep “Remove sample data” available independently of creation. Seed a disposable book, disable the flag, and remove examples from each client. Confirm original real balances and exported records agree.

[Sample amounts and cleanup policy](../apps/api/src/routes/sample-data.ts#L80) · [Web settings](../apps/web/app/(app)/settings/page.tsx#L386) · [Android profile](../apps/app/app/(tabs)/profile.tsx#L461) · [Sample lifecycle](onboarding-and-sample-data.md#L23)

## P2 · Daily use, responsive design and accessibility

### 08 · Adding a customer takes users to a list with no visible add action

**Web reproduced.** The desktop dashboard devotes two charts to the same five recent entries while “Record payment” and “Give credit” appear only on the narrow layout. The dashboard's “Add Customer” opened the directory with no dialog. At 360 × 800 with [45 rows](ui-ux-2026-12-12/longlist.png), the supposedly fixed button began at y = 4,276. With reduced motion enabled it returned to y = 676. The fixed bar sits inside the animated page wrapper. “View all” under Recent Transactions also goes to the customer directory.

**Fix and verify.** Open creation directly from the dashboard and bring its quick-entry actions to desktop. Move one of the duplicate chart summaries below the list of debtors. Place the fixed bar outside the animated wrapper. Route “View all” to history or rename it “Browse customers.” Test empty, short and long directories with motion enabled and disabled. Keep the last row and bottom navigation reachable.

[Dashboard links](../apps/web/app/(app)/dashboard/page.tsx#L330) · [Customer action](../apps/web/app/(app)/customers/page.tsx#L112) · [Animation](../apps/web/app/globals.css#L640)

### 09 · A payment becomes a “Debit” and disappears from payment search

**Web reproduced.** The form calls the method optional. A ₹500 payment with no method or note appeared as [“Debit”](ui-ux-2026-12-12/no-method.png), while Total Paid included ₹500. Searching [“payment” returned no matches](ui-ux-2026-12-12/payment-query.png) with both rows loaded. Search checks raw types and notes on loaded pages only. The footer still said “Showing all 2 transactions.”

**Fix and verify.** Preserve the user's chosen action in history, filters and statements. If unrelated debits are supported, represent them explicitly. Match visible labels, methods and notes. Distinguish loaded results from all history, including counts. Test a methodless payment and a matching entry beyond the first ten rows.

[Payment classification](../apps/web/lib/payments.ts#L18) · [Filter](../apps/web/app/(app)/customers/detail/CustomerDetailView.tsx#L142) · [Footer](../apps/web/app/(app)/customers/detail/CustomerDetailView.tsx#L380)

### 10 · Web sign-in overpromises offline support

**Web reproduced.** [Desktop sign-in](ui-ux-2026-12-12/login-1440light.png) advertises “Works offline.” Disconnecting before submitting a payment left a [spinner with no save status](ui-ux-2026-12-12/offline.png). An offline reload failed. The durable queue belongs to Android. A shopkeeper cannot tell whether to enter the payment again.

**Fix and verify.** Qualify the claim as “Offline entry on Android.” On web, explain whether a write is waiting, saved or unsent, and prevent a second submission while its outcome is unknown. Test disconnect, reconnect and reload against a disposable backend, verifying exactly one saved entry.

[Sign-in claim](../apps/web/components/login/BrandPanel.tsx#L38) · [Web mutation](../apps/web/hooks/useTransactions.ts#L75) · [Android queue](offline-queue.md)

### 11 · Transaction rows sacrifice the details needed to identify an entry

**Web reproduced.** At [320 px](ui-ux-2026-12-12/rows-320light.png), the search toolbar clips the add control and a short note is reduced to a few characters. At [360 px with ₹12,34,567](ui-ux-2026-12-12/large-rows.png), the timestamp wraps across five lines. Edit and Delete keep more horizontal space than the transaction context.

**Fix and verify.** Put type and amount on one line, then give the note, date and running balance the row width. Move secondary actions into a clearly named menu with the amount and date in its accessible name. Test long notes, Devanagari and seven-digit amounts at 320 and 360 px. Keep the amount intact.

[Transaction row](../apps/web/components/transactions/TransactionItem.tsx#L38) · [Toolbar](../apps/web/app/(app)/customers/detail/CustomerDetailView.tsx#L283)

### 12 · Mobile statements hide all three money columns

**Web measured.** At 360 px the [statement table](ui-ux-2026-12-12/stmt-table.png) occupies 520 px inside a 276 px scroll area. Only Date and Description are initially visible. The scroll area lacks a visible cue and axe flagged keyboard access. The desktop table works well.

**Fix and verify.** Use compact stacked entries on narrow screens, with amount and resulting balance visible together. Keep the table for desktop and print. If horizontal scrolling remains, label the region, make it focusable and show the direction of further content. Check keyboard-only navigation and touch.

[Statement table](../apps/web/app/(app)/customers/statement/StatementView.tsx#L368)

### 13 · Rendered controls fail contrast and keyboard checks

**Web measured.** The repository visual checks passed. Actual backgrounds, tints and opacity produced these axe readings against a 4.5∶1 normal-text target.

| Control | Theme | Contrast |
|---|---|---|
| Selected “None” in payment method | Dark | 3.26∶1 |
| Optional field hints | Dark | 3.37∶1 |
| Selected Collection sort | Dark | 3.81∶1 |
| Active Customers sidebar label | Light | 3.99∶1 |
| Inactive sidebar links | Light | 4.42∶1 |

The transaction type buttons expose radio roles, but Left Arrow on “You Got” left it selected. The desktop account trigger displays the user's name while its accessible name says only “Account details.”

**Fix and verify.** Test text against the actual selected surface in each theme. Use native radios or implement arrow navigation and one tab stop. Include the displayed name in the account control's accessible name. Repeat with keyboard, speech input and a screen reader.

[Payment controls](../apps/web/components/transactions/TransactionDialog.tsx#L225) · [Collection sort](../apps/web/app/(app)/collection/page.tsx#L174) · [Sidebar](../apps/web/components/AppSidebar.tsx#L162)

### 14 · Settings navigation overlaps the active panel

**Web measured.** At [320 × 640](ui-ux-2026-12-12/settings-320light.png), four tabs wrapped across three rows inside a 36 px container. “Security & Danger” occupied y = 211–236 while the account panel began at y = 216. The overlap makes a security destination look like part of another panel.

**Fix and verify.** Let the tab list size itself to its rows. Use a two-column grid or a single vertical list on small screens. Confirm all tabs sit above their panel and have visible focus at 320 and 360 px with enlarged text.

[Settings layout](../apps/web/app/(app)/settings/page.tsx#L187) · [Tab sizing](../apps/web/components/ui/tabs.tsx#L29)

## P3 · First impression

### 15 · Small-screen sign-in loses the product identity

**Web reproduced.** [Mobile sign-in](ui-ux-2026-12-12/login-360dark.png) shows “Welcome back” and a Google button without a visible product name or purpose. The [onboarding close button](ui-ux-2026-12-12/new3.png) covers part of the step counter. The desktop brand panel already supplies the missing context.

**Fix and verify.** Put the logo and “Sign in to Ledger-X” in the compact card. Reserve space for the close control on every step. Verify a first-time visitor can identify the app and read progress at 320 and 360 px.

[Sign-in card](../apps/web/app/login/page.tsx#L43) · [Onboarding](../apps/web/components/onboarding/OnboardingFlow.tsx#L82)

## Review method and limits

- Tested a local Next.js production build in Chrome 158 with synthetic data from the [repository mock](../scripts/mock-api.ts), supplemented with balance and feature-flag responses. Scenarios included failed reads, duplicate names, advances, large amounts, long lists, offline submission and first run. No production account was used.
- Inspected login, dashboard, customers, detail, statement, collection and settings at 1440 × 900 in both themes and at 360 × 800 and 320 × 640. Also tested short dialog viewports. Ran axe-core 4.14.1 on selected rendered states and checked keyboard behavior, control bounds and scrolling. The web build and `bun run check:visual` passed.
- Android findings rely on source inspection. For 01, ran the extracted collection merge and URI builder with synthetic inputs and compared the result to the API's `computeReceivables`. No Android emulator was available. Native layout, TalkBack, keyboard behavior and full offline replay need device verification.
- This was a heuristic and implementation audit. It did not include shopkeeper interviews, live OAuth, real transfers, destructive actions, physical printing or a full accessibility conformance evaluation. The examples demonstrate possible outcomes. Their frequency in real shops is unknown.
