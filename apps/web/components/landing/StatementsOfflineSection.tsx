"use client";

import { useState } from "react";
import {
  CheckCircle2,
  CloudOff,
  Download,
  Lock,
  Printer,
  RefreshCw,
} from "lucide-react";
import { formatCurrency, formatSignedCurrency } from "@/lib/format";
import {
  ANDROID_RELEASES_URL,
  INITIAL_OFFLINE_QUEUE,
  SAMPLE_SHOP_NAME,
  SAMPLE_STATEMENTS,
  type StatementPeriod,
} from "@/components/landing/sample-data";

const PERIOD_TABS: readonly { id: StatementPeriod; label: string }[] = [
  { id: "30d", label: "30 days" },
  { id: "90d", label: "90 days" },
  { id: "all", label: "All time" },
];

export function StatementsOfflineSection() {
  const [period, setPeriod] = useState<StatementPeriod>("30d");
  const [synced, setSynced] = useState(false);

  const statement = SAMPLE_STATEMENTS[period];
  const closingBalance =
    statement.entries[statement.entries.length - 1]?.balanceAfter ??
    statement.openingBalance;

  return (
    <section
      id="statements"
      aria-labelledby="statements-heading"
      className="border-b border-border bg-background"
    >
      <div className="mx-auto max-w-6xl px-4 pt-8 pb-5 sm:px-6 lg:px-8 lg:pt-9">
        <h2
          id="statements-heading"
          className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
        >
          Printable A4 statements &amp; offline Android
        </h2>
        <p className="mt-1.5 max-w-2xl text-base leading-relaxed text-muted-foreground">
          Hand a customer a clean monthly account sheet on web, or capture
          credit on a ₹7,000 Android phone when counter signal drops.
        </p>
      </div>

      <div className="border-t border-border">
        <div className="mx-auto max-w-6xl sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 sm:border-x sm:border-border lg:grid-cols-12">
            {/* Left: Crisp A4 Printable Statement Sheet */}
            <div className="px-4 py-7 sm:px-6 lg:col-span-7 lg:border-r lg:border-border lg:px-8">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-2.5">
                <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <Printer
                    className="h-4 w-4 text-brand-text"
                    aria-hidden="true"
                  />
                  <span>Customer statement (A4 PDF · sample)</span>
                </div>

                {/* Underline tabs per MASTER.md §4.2 */}
                <div
                  role="tablist"
                  aria-label="Statement period"
                  className="flex items-center gap-5"
                >
                  {PERIOD_TABS.map((tab) => {
                    const active = tab.id === period;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setPeriod(tab.id)}
                        className={`min-h-11 border-b-2 pb-1 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                          active
                            ? "border-brand-text text-brand-text"
                            : "border-transparent text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* A4 print-sheet specimen — crisp ruled paper edge, not a generic dashboard card */}
              <div className="landing-sheet-shadow mt-5 border border-border border-t-2 border-t-foreground bg-card">
                <div className="flex flex-col gap-3 border-b border-border px-4 py-4 sm:flex-row sm:items-start sm:justify-between sm:px-5">
                  <div>
                    <p className="text-sm font-bold text-foreground">
                      {SAMPLE_SHOP_NAME}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Statement for Meena Traders · {statement.rangeLabel}
                    </p>
                  </div>
                  <div className="text-left sm:text-right">
                    <p className="font-mono text-xs uppercase tracking-[0.08em] text-muted-foreground">
                      Closing balance
                    </p>
                    <p className="font-mono text-lg font-bold text-destructive tabular-nums">
                      {formatCurrency(closingBalance)}
                    </p>
                  </div>
                </div>

                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/40 font-mono text-xs uppercase tracking-[0.06em] text-muted-foreground">
                      <th className="px-3.5 py-2.5 font-medium sm:px-5">Date</th>
                      <th className="px-2.5 py-2.5 font-medium sm:px-3">Entry</th>
                      <th className="px-3.5 py-2.5 text-right font-medium sm:px-3">
                        Amount
                      </th>
                      <th className="hidden px-5 py-2.5 text-right font-medium sm:table-cell">
                        Balance
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    <tr className="text-xs text-muted-foreground">
                      <td className="px-3.5 py-2.5 font-mono sm:px-5">
                        Opening
                      </td>
                      <td className="px-2.5 py-2.5 sm:px-3">
                        Balance brought forward
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-foreground sm:px-3">
                        <span className="sm:hidden">
                          {formatCurrency(statement.openingBalance)}
                        </span>
                        <span className="hidden sm:inline">—</span>
                      </td>
                      <td className="hidden px-5 py-2.5 text-right font-mono tabular-nums text-foreground sm:table-cell">
                        {formatCurrency(statement.openingBalance)}
                      </td>
                    </tr>
                    {statement.entries.map((entry) => (
                      <tr key={entry.id}>
                        <td className="whitespace-nowrap px-3.5 py-3 font-mono text-xs text-muted-foreground sm:px-5">
                          {entry.date}
                        </td>
                        <td className="px-2.5 py-3 text-sm text-foreground sm:px-3">
                          <span>{entry.label}</span>
                          {entry.method && (
                            <span className="ml-2 rounded-full border border-border bg-muted px-2 py-0.5 font-mono text-xs text-muted-foreground">
                              {entry.method}
                            </span>
                          )}
                        </td>
                        <td
                          className={`whitespace-nowrap px-3.5 py-3 text-right font-mono text-sm font-semibold tabular-nums sm:px-3 ${
                            entry.type === "payment"
                              ? "text-positive"
                              : "text-foreground"
                          }`}
                        >
                          <div>
                            {entry.type === "payment"
                              ? formatSignedCurrency(entry.amount, "+")
                              : formatSignedCurrency(entry.amount, "−")}
                          </div>
                          <div className="mt-0.5 text-xs font-normal text-muted-foreground sm:hidden">
                            Bal {formatCurrency(entry.balanceAfter)}
                          </div>
                        </td>
                        <td className="hidden whitespace-nowrap px-5 py-3 text-right font-mono text-sm tabular-nums text-foreground sm:table-cell">
                          {formatCurrency(entry.balanceAfter)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-muted/30 px-4 py-2.5 text-xs text-muted-foreground sm:px-5">
                  <span>API-computed running totals · prints clean to A4</span>
                  <span className="font-mono">Shareable as PDF on Android</span>
                </div>
              </div>
            </div>

            {/* Right: Android offline queue & App Lock — hairline-ruled column */}
            <div className="flex flex-col justify-between border-t border-border bg-card/40 px-4 py-7 sm:px-6 lg:col-span-5 lg:border-t-0 lg:px-8">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                    {synced ? (
                      <CheckCircle2
                        className="h-4 w-4 text-brand-text"
                        aria-hidden="true"
                      />
                    ) : (
                      <CloudOff
                        className="h-4 w-4 text-brand-text"
                        aria-hidden="true"
                      />
                    )}
                    <span>Android offline write queue</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSynced((prev) => !prev)}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground transition-colors hover:bg-muted sm:min-h-9 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    {synced ? "Simulate offline" : "Simulate reconnect"}
                  </button>
                </div>

                <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
                  Entries captured with no signal persist across restarts and
                  replay exactly once when your phone reconnects.
                </p>

                <ul
                  className="mt-5 divide-y divide-border border-y border-border"
                  aria-label="Sample offline write queue"
                >
                  {INITIAL_OFFLINE_QUEUE.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center justify-between gap-3 py-3.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-foreground">
                          {item.customer}
                        </p>
                        <p className="mt-0.5 font-mono text-xs text-muted-foreground">
                          {item.capturedAt} ·{" "}
                          {synced ? "Synced once" : "Queued on device"}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p
                          className={`font-mono text-sm font-bold tabular-nums ${
                            item.type === "payment"
                              ? "text-positive"
                              : "text-foreground"
                          }`}
                        >
                          {item.type === "payment"
                            ? formatSignedCurrency(item.amount, "+")
                            : formatSignedCurrency(item.amount, "−")}
                        </p>
                        {item.method && (
                          <p className="font-mono text-xs text-muted-foreground">
                            {item.method}
                          </p>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>

                <p className="sr-only" aria-live="polite">
                  {synced
                    ? "Queued offline entries synced once."
                    : "Two sample entries queued offline on device."}
                </p>

                {/* Device-local App Lock */}
                <div className="mt-6">
                  <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                    <Lock
                      className="h-4 w-4 text-brand-text"
                      aria-hidden="true"
                    />
                    <span>Device-local PIN &amp; biometric app lock</span>
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                    Auto-locks after inactivity and masks customer balances in
                    the Android app switcher when you hand your phone across the
                    counter.
                  </p>
                </div>
              </div>

              <div className="mt-6 border-t border-border pt-4">
                <a
                  href={ANDROID_RELEASES_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-brand-text underline transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  Get latest Android release APK on GitHub
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
