"use client";

import { useState } from "react";
import { Check, Copy, Database, Terminal } from "lucide-react";
import { formatCurrency } from "@/lib/format";
import {
  EXPORT_ARTIFACTS,
  MCP_TOOLS,
  SAMPLE_MONTHLY_FLOW,
} from "@/components/landing/sample-data";

const MCP_ADD_COMMAND =
  "claude mcp add --transport http ledger-x https://server-v2.mayankxdev13.workers.dev/mcp";

const CHART_MAX = 50000;
const Y_TICKS = [50000, 25000, 0] as const;

export function AnalyticsPortabilitySection() {
  const [copiedCmd, setCopiedCmd] = useState(false);
  const [copyStatus, setCopyStatus] = useState("");

  const totalCredit = SAMPLE_MONTHLY_FLOW.reduce((sum, m) => sum + m.credit, 0);
  const totalPaid = SAMPLE_MONTHLY_FLOW.reduce((sum, m) => sum + m.paid, 0);

  const handleCopyCommand = async () => {
    try {
      await navigator.clipboard.writeText(MCP_ADD_COMMAND);
      setCopiedCmd(true);
      setCopyStatus("Claude Code MCP command copied to clipboard.");
      window.setTimeout(() => setCopiedCmd(false), 2200);
    } catch {
      setCopiedCmd(false);
      setCopyStatus("Could not copy MCP command in this browser.");
    }
  };

  return (
    <>
      {/* Band 3: Evening Desk Analytics & Single-Book Discipline */}
      <section
        aria-labelledby="analytics-heading"
        className="border-b border-border bg-background"
      >
        <div className="mx-auto max-w-6xl px-4 pt-11 pb-5 sm:px-6 lg:px-8 lg:pt-12">
          <h2
            id="analytics-heading"
            className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
          >
            One book across counter and evening desk
          </h2>
          <p className="mt-1.5 max-w-2xl text-base leading-relaxed text-muted-foreground">
            Web and Android stay in sync on the same live shop book — review
            12-month credit vs. payment trends and top debtors without juggling
            spreadsheets.
          </p>
        </div>

        <div className="border-t border-border">
          <div className="mx-auto max-w-6xl sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 sm:border-x sm:border-border lg:grid-cols-12">
              {/* Left: Accessible hatched vs solid flow chart with ≥12px real HTML labels */}
              <div className="bg-card px-4 py-7 sm:px-6 lg:col-span-7 lg:border-r lg:border-border lg:px-8">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm font-semibold text-foreground">
                    Credit given vs. Payments received (6-month sample)
                  </p>

                  <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-2">
                      <svg
                        width="14"
                        height="14"
                        viewBox="0 0 14 14"
                        aria-hidden="true"
                        className="rounded-xs border border-border"
                      >
                        <defs>
                          <pattern
                            id="legend-credit-hatch"
                            width="4"
                            height="4"
                            patternUnits="userSpaceOnUse"
                            patternTransform="rotate(45)"
                          >
                            <rect
                              width="4"
                              height="4"
                              fill="var(--chart-2)"
                              fillOpacity="0.22"
                            />
                            <line
                              x1="0"
                              y1="0"
                              x2="0"
                              y2="4"
                              stroke="var(--chart-2)"
                              strokeWidth="1.5"
                            />
                          </pattern>
                        </defs>
                        <rect
                          width="14"
                          height="14"
                          fill="url(#legend-credit-hatch)"
                        />
                      </svg>
                      Credit given (hatched)
                    </span>

                    <span className="inline-flex items-center gap-2">
                      <span
                        className="inline-block h-3.5 w-3.5 rounded-xs bg-positive"
                        aria-hidden="true"
                      />
                      Payment received
                    </span>
                  </div>
                </div>

                {/* Responsive chart: crisp 12px HTML ticks + SVG hatched/solid bars */}
                <figure className="mt-6">
                  <div className="grid grid-cols-[44px_1fr] gap-2 sm:gap-3">
                    {/* Y-axis ticks (always ≥12px) */}
                    <div
                      aria-hidden="true"
                      className="flex h-44 flex-col justify-between text-right font-mono text-xs text-muted-foreground tabular-nums"
                    >
                      {Y_TICKS.map((tick) => (
                        <span key={tick}>
                          {tick === 0 ? "₹0" : `₹${tick / 1000}k`}
                        </span>
                      ))}
                    </div>

                    {/* Plot area */}
                    <div>
                      <div className="relative h-44 border-b border-border">
                        {/* Gridlines */}
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 flex flex-col justify-between"
                        >
                          <div className="border-t border-dashed border-border" />
                          <div className="border-t border-dashed border-border" />
                          <div />
                        </div>

                        {/* Shared SVG pattern definition */}
                        <svg
                          className="sr-only"
                          aria-hidden="true"
                          width="0"
                          height="0"
                        >
                          <defs>
                            <pattern
                              id="credit-bar-hatch"
                              width="6"
                              height="6"
                              patternUnits="userSpaceOnUse"
                              patternTransform="rotate(45)"
                            >
                              <rect
                                width="6"
                                height="6"
                                fill="var(--chart-2)"
                                fillOpacity="0.24"
                              />
                              <line
                                x1="0"
                                y1="0"
                                x2="0"
                                y2="6"
                                stroke="var(--chart-2)"
                                strokeWidth="1.8"
                              />
                            </pattern>
                          </defs>
                        </svg>

                        {/* 6-month paired bar groups */}
                        <div
                          role="img"
                          aria-label={`Sample 6-month cash flow: ${formatCurrency(totalCredit)} credit given and ${formatCurrency(totalPaid)} payments received across July through December.`}
                          className="relative grid h-full grid-cols-6 items-end gap-2 px-1 sm:gap-4 sm:px-2"
                        >
                          {SAMPLE_MONTHLY_FLOW.map((item) => {
                            const creditPct = Math.round(
                              (item.credit / CHART_MAX) * 100,
                            );
                            const paidPct = Math.round(
                              (item.paid / CHART_MAX) * 100,
                            );
                            return (
                              <div
                                key={item.month}
                                className="flex h-full items-end justify-center gap-1 sm:gap-1.5"
                              >
                                <svg
                                  width="100%"
                                  height={`${creditPct}%`}
                                  aria-hidden="true"
                                  className="max-w-[22px] overflow-visible"
                                >
                                  <rect
                                    width="100%"
                                    height="100%"
                                    rx="3"
                                    fill="url(#credit-bar-hatch)"
                                    stroke="var(--chart-2)"
                                    strokeWidth="1"
                                  />
                                </svg>
                                <div
                                  style={{ height: `${paidPct}%` }}
                                  className="w-full max-w-[22px] rounded-t-[3px] bg-positive"
                                />
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* X-axis month labels (always ≥12px) */}
                      <div className="mt-2.5 grid grid-cols-6 gap-2 px-1 text-center font-mono text-xs text-muted-foreground sm:gap-4 sm:px-2">
                        {SAMPLE_MONTHLY_FLOW.map((item) => (
                          <span key={item.month}>{item.month}</span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <figcaption className="mt-5 border-t border-border pt-3.5 text-xs leading-relaxed text-muted-foreground">
                    Sample 6-month summary:{" "}
                    <span className="font-mono font-semibold text-foreground tabular-nums">
                      {formatCurrency(totalCredit)}
                    </span>{" "}
                    credit given and{" "}
                    <span className="font-mono font-semibold text-positive tabular-nums">
                      {formatCurrency(totalPaid)}
                    </span>{" "}
                    received in payments.
                  </figcaption>
                </figure>
              </div>

              {/* Right: Three hairline-separated operational truths */}
              <div className="divide-y divide-border border-t border-border lg:col-span-5 lg:border-t-0">
                <div className="px-4 py-6 sm:px-6 lg:px-8">
                  <h3 className="text-base font-bold text-foreground">
                    Single book, resolved on the server
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                    Every credit and payment lands directly in your shop&apos;s
                    default khata. No book pickers to mis-tap while a customer
                    is waiting.
                  </p>
                </div>

                <div className="px-4 py-6 sm:px-6 lg:px-8">
                  <h3 className="text-base font-bold text-foreground">
                    Money direction is never ambiguous
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                    Sign, label, and color always agree: credit given stays
                    neutral ink, payments received turn emerald, and 60+ day
                    receivables flag in rose.
                  </p>
                </div>

                <div className="px-4 py-6 sm:px-6 lg:px-8">
                  <h3 className="text-base font-bold text-foreground">
                    Safe first run with labelled sample rows
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                    New shops can explore statements and UPI QR links with
                    sample entries first — sample rows clear in one step and
                    never appear in real exports.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Band 4: Data Portability & Authenticated MCP v2 */}
      <section
        id="portability"
        aria-labelledby="portability-heading"
        className="border-b border-border bg-background"
      >
        <div className="mx-auto max-w-6xl px-4 pt-11 pb-5 sm:px-6 lg:px-8 lg:pt-12">
          <h2
            id="portability-heading"
            className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
          >
            Your khata never locks you in
          </h2>
          <p className="mt-1.5 max-w-2xl text-base leading-relaxed text-muted-foreground">
            Export every customer and transaction to CSV or JSON, close your
            account yourself, or connect AI assistants through the scoped OAuth
            2.1 MCP server.
          </p>
        </div>

        <div className="border-t border-border">
          <div className="mx-auto max-w-6xl sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 sm:border-x sm:border-border lg:grid-cols-12">
              {/* Left: Export & Deletion Manifest — direct hairline table rows */}
              <div className="bg-card px-4 py-7 sm:px-6 lg:col-span-6 lg:border-r lg:border-border lg:px-8">
                <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <Database
                    className="h-4 w-4 text-brand-text"
                    aria-hidden="true"
                  />
                  <span>Self-serve export &amp; deletion</span>
                </div>

                <ul className="mt-4 divide-y divide-border border-y border-border">
                  {EXPORT_ARTIFACTS.map((item) => (
                    <li
                      key={item.file}
                      className="flex items-start justify-between gap-4 py-3.5"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-foreground">
                          {item.title}
                        </p>
                        <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                          {item.scope}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <span className="inline-block rounded-full border border-border bg-muted px-2.5 py-0.5 font-mono text-xs text-muted-foreground">
                          {item.format}
                        </span>
                        <p className="mt-1 font-mono text-xs text-muted-foreground">
                          {item.file}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Right: Authenticated MCP v2 — direct hairline rows */}
              <div className="border-t border-border bg-card/40 px-4 py-7 sm:px-6 lg:col-span-6 lg:border-t-0 lg:px-8">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                    <Terminal
                      className="h-4 w-4 text-brand-text"
                      aria-hidden="true"
                    />
                    <span>
                      Authenticated MCP v2{" "}
                      <code className="font-mono text-xs text-muted-foreground">
                        /mcp
                      </code>
                    </span>
                  </div>
                  <span className="font-mono text-xs text-muted-foreground">
                    OAuth 2.1 + PKCE
                  </span>
                </div>

                <ul className="mt-4 divide-y divide-border border-y border-border">
                  {MCP_TOOLS.map((tool) => (
                    <li
                      key={tool.name}
                      className="flex items-start justify-between gap-4 py-3"
                    >
                      <div className="min-w-0">
                        <p className="font-mono text-sm font-semibold text-foreground">
                          {tool.name}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {tool.summary}
                        </p>
                      </div>
                      <span className="shrink-0 font-mono text-xs text-brand-text">
                        {tool.scope}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="mt-4 flex items-center justify-between gap-2 rounded-lg border border-border bg-card px-3.5 py-1.5">
                  <code className="truncate font-mono text-xs text-foreground">
                    {MCP_ADD_COMMAND}
                  </code>
                  <button
                    type="button"
                    onClick={handleCopyCommand}
                    aria-label="Copy Claude Code MCP command"
                    className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-border bg-background text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    {copiedCmd ? (
                      <Check
                        className="h-4 w-4 text-positive"
                        aria-hidden="true"
                      />
                    ) : (
                      <Copy className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>

                <p className="sr-only" aria-live="polite">
                  {copyStatus}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
