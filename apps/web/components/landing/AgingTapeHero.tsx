"use client";

import { useState } from "react";
import Link from "next/link";
import QRCode from "react-qr-code";
import {
  BookOpen,
  Check,
  Copy,
  Download,
  Minus,
  Plus,
  RotateCcw,
} from "lucide-react";
import { LOGIN_ROUTE } from "@/lib/auth-redirect";
import { formatCurrency, formatSignedCurrency } from "@/lib/format";
import { oldestUnpaidLabel } from "@/lib/labels";
import { buildUpiUri } from "@/lib/upi";
import {
  ANDROID_RELEASES_URL,
  SAMPLE_SHOP_NAME,
  SAMPLE_SHOP_UPI,
  bucketForAge,
  computeAgingBuckets,
  type AgingBucketId,
  type SampleCustomer,
} from "@/components/landing/sample-data";

interface AgingTapeHeroProps {
  customers: readonly SampleCustomer[];
  selectedId: string;
  onSelectCustomer: (id: string) => void;
  onRecordSamplePayment: (id: string) => void;
  onAddSampleCredit: (id: string) => void;
  onResetSample: () => void;
  isModified: boolean;
  announcement: string;
  onAnnounce: (message: string) => void;
}

export function AgingTapeHero({
  customers,
  selectedId,
  onSelectCustomer,
  onRecordSamplePayment,
  onAddSampleCredit,
  onResetSample,
  isModified,
  announcement,
  onAnnounce,
}: AgingTapeHeroProps) {
  const [activeBucket, setActiveBucket] = useState<AgingBucketId | null>(null);
  const [copiedUri, setCopiedUri] = useState(false);

  const buckets = computeAgingBuckets(customers);
  const activeCount = customers.filter((c) => c.balance > 0).length;
  const selectedCustomer =
    customers.find((c) => c.id === selectedId) ?? customers[0];

  const upiUri = buildUpiUri({
    upiId: SAMPLE_SHOP_UPI,
    payeeName: SAMPLE_SHOP_NAME,
    amount: selectedCustomer.balance > 0 ? selectedCustomer.balance : undefined,
    note: `Khata balance - ${selectedCustomer.name}`,
  });

  const handleToggleBucket = (bucket: AgingBucketId) => {
    const next = activeBucket === bucket ? null : bucket;
    setActiveBucket(next);
    if (next) {
      const match = customers.find(
        (c) => c.balance > 0 && bucketForAge(c.ageDays) === next,
      );
      if (match) onSelectCustomer(match.id);
    }
  };

  const handleCopyUpi = async () => {
    try {
      await navigator.clipboard.writeText(upiUri);
      setCopiedUri(true);
      onAnnounce(`Copied UPI payment link for ${selectedCustomer.name}.`);
      window.setTimeout(() => setCopiedUri(false), 2200);
    } catch {
      setCopiedUri(false);
      onAnnounce("Could not copy UPI link in this browser.");
    }
  };

  const freshWeight = Math.max(buckets.fresh, 1);
  const warnWeight = Math.max(buckets.warn, 1);
  const overdueWeight = Math.max(buckets.overdue, 1);

  return (
    <section
      id="khata"
      aria-labelledby="hero-heading"
      className="border-b border-border bg-background"
    >
      {/* Row 1A: Two-zone hairline ledger header with continuous outer grid frame */}
      <div className="border-b border-border">
        <div className="mx-auto max-w-6xl sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 sm:border-x sm:border-border lg:grid-cols-12">
            <div className="px-4 py-7 sm:px-6 lg:col-span-8 lg:border-r lg:border-border lg:px-8 lg:py-8">
              <h1
                id="hero-heading"
                className="max-w-xl text-3xl font-bold leading-[1.08] tracking-[-0.025em] text-foreground text-balance sm:text-4xl lg:text-[2.6rem]"
              >
                Know every rupee owed before the shutter comes down.
              </h1>

              <p className="mt-3 max-w-xl text-base leading-relaxed text-muted-foreground">
                Single-book credit tracking across Android and web — built for
                the shop counter.
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-3">
                <Link
                  href={LOGIN_ROUTE}
                  data-primary-action="true"
                  className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition-colors duration-150 hover:bg-brand-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  Continue with Google
                </Link>

                <a
                  href={ANDROID_RELEASES_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border bg-card px-5 py-2.5 text-sm font-semibold text-foreground transition-colors duration-150 hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  <Download
                    className="h-4 w-4 text-muted-foreground"
                    aria-hidden="true"
                  />
                  Download Android APK
                </a>
              </div>
            </div>

            <div className="flex flex-col justify-center border-t border-border bg-card/45 px-4 py-5 sm:px-6 lg:col-span-4 lg:border-t-0 lg:px-8 lg:py-8">
              <div className="flex items-center gap-2 font-mono text-xs font-medium uppercase tracking-[0.08em] text-muted-foreground">
                <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Sample shop · Total outstanding</span>
              </div>

              <p
                key={buckets.total}
                data-hero-thesis="true"
                className="ledger-settle mt-2 font-mono text-4xl font-bold leading-none tracking-tight text-foreground tabular-nums sm:text-[2.75rem]"
              >
                {formatCurrency(buckets.total)}
              </p>

              <p className="mt-2 text-sm text-muted-foreground">
                Across {activeCount} active{" "}
                {activeCount === 1 ? "customer" : "customers"} ·{" "}
                {SAMPLE_SHOP_NAME}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Row 1B: Full-width 3-segment proportional FIFO receivables aging strip */}
      <div className="border-b border-border bg-background">
        <div className="mx-auto max-w-6xl sm:px-6 lg:px-8">
          <div
            role="group"
            aria-label="Sample receivables FIFO aging buckets"
            className="flex flex-col overflow-hidden sm:flex-row sm:border-x sm:border-border"
          >
            <button
              type="button"
              onClick={() => handleToggleBucket("0-30")}
              aria-pressed={activeBucket === "0-30"}
              style={{ flexGrow: freshWeight }}
              className="flex min-h-[68px] basis-0 flex-col justify-center bg-aging-fresh px-5 py-2.5 text-left text-aging-fresh-foreground transition-[flex-grow,opacity] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring"
            >
              <span className="text-xs font-medium opacity-85">0–30 days</span>
              <span className="mt-0.5 font-mono text-lg font-bold tabular-nums sm:text-xl">
                {formatCurrency(buckets.fresh)}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleToggleBucket("31-60")}
              aria-pressed={activeBucket === "31-60"}
              style={{ flexGrow: warnWeight }}
              className="flex min-h-[68px] basis-0 flex-col justify-center bg-aging-warn px-5 py-2.5 text-left text-aging-warn-foreground transition-[flex-grow,opacity] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring"
            >
              <span className="text-xs font-medium opacity-90">31–60 days</span>
              <span className="mt-0.5 font-mono text-lg font-bold tabular-nums sm:text-xl">
                {formatCurrency(buckets.warn)}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleToggleBucket("60+")}
              aria-pressed={activeBucket === "60+"}
              style={{ flexGrow: overdueWeight }}
              className="flex min-h-[68px] basis-0 flex-col justify-center bg-aging-overdue px-5 py-2.5 text-left text-aging-overdue-foreground transition-[flex-grow,opacity] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring"
            >
              <span className="text-xs font-medium opacity-95">
                60+ days overdue
              </span>
              <span className="mt-0.5 font-mono text-lg font-bold tabular-nums sm:text-xl">
                {formatCurrency(buckets.overdue)}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Row 1C: Two-zone closing tape — Reconciled register + Pinned UPI QR slip */}
      <div id="collection" className="mx-auto max-w-6xl sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 sm:border-x sm:border-border lg:grid-cols-12">
          {/* Left: Itemized hairline customer register */}
          <div className="flex flex-col bg-card lg:col-span-8 lg:border-r lg:border-border">
            <ul
              className="flex-1 divide-y divide-border"
              aria-label="Sample shop customer khata"
            >
              {customers.map((customer) => {
                const isSelected = customer.id === selectedCustomer.id;
                const bucket = bucketForAge(customer.ageDays);
                const isDimmed =
                  activeBucket !== null &&
                  (customer.balance === 0 || bucket !== activeBucket);
                const isOverdue =
                  customer.balance > 0 && customer.ageDays >= 60;

                const ageLabel =
                  customer.balance > 0
                    ? oldestUnpaidLabel(customer.ageDays)
                    : "Settled";

                return (
                  <li key={customer.id}>
                    <button
                      type="button"
                      onClick={() => onSelectCustomer(customer.id)}
                      aria-pressed={isSelected}
                      className={`flex w-full min-h-[62px] items-center justify-between gap-4 px-4 py-2.5 text-left transition-colors duration-150 sm:px-6 lg:px-8 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring ${
                        isSelected
                          ? "bg-muted/80"
                          : "bg-card hover:bg-muted/45"
                      } ${isDimmed ? "opacity-45" : "opacity-100"}`}
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate text-[15px] font-semibold text-foreground">
                            {customer.name}
                          </span>
                          {isSelected && (
                            <span className="rounded-full border border-border bg-background px-2 py-0.5 font-mono text-xs text-brand-text">
                              Selected
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground sm:text-[13px]">
                          <span>{ageLabel}</span>
                          {customer.activityType === "payment" && (
                            <span className="font-mono font-medium text-positive tabular-nums">
                              · {formatSignedCurrency(customer.latestAmount, "+")}{" "}
                              {customer.latestNote}
                            </span>
                          )}
                          {customer.activityType === "credit" && (
                            <span className="font-mono font-medium text-foreground tabular-nums">
                              · {formatSignedCurrency(customer.latestAmount, "−")}{" "}
                              {customer.latestNote}
                            </span>
                          )}
                        </p>
                      </div>

                      <div className="shrink-0 text-right">
                        <span
                          className={`font-mono text-base font-bold tabular-nums sm:text-lg ${
                            isOverdue
                              ? "text-destructive"
                              : customer.balance === 0
                                ? "text-positive"
                                : "text-foreground"
                          }`}
                        >
                          {formatCurrency(customer.balance)}
                        </span>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>

            {/* Interactive counter bar to test live ledger updates */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-border bg-muted/45 px-4 py-2.5 sm:px-6 lg:px-8">
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span className="font-medium text-foreground">
                  Try on {selectedCustomer.name}:
                </span>
                {activeBucket && (
                  <button
                    type="button"
                    onClick={() => setActiveBucket(null)}
                    className="inline-flex min-h-11 items-center underline hover:text-foreground sm:min-h-8"
                  >
                    Clear {activeBucket}d filter
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onRecordSamplePayment(selectedCustomer.id)}
                  disabled={selectedCustomer.balance === 0}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-semibold text-positive transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-45 sm:min-h-9 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Record ₹1,000 UPI
                </button>

                <button
                  type="button"
                  onClick={() => onAddSampleCredit(selectedCustomer.id)}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground transition-colors hover:bg-muted sm:min-h-9 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add ₹1,000 credit
                </button>

                {isModified && (
                  <button
                    type="button"
                    onClick={onResetSample}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground sm:min-h-9 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    Reset
                  </button>
                )}
              </div>
            </div>

            <p className="sr-only" aria-live="polite">
              {announcement}
            </p>
          </div>

          {/* Right: Pinned live UPI collection slip */}
          <div className="flex flex-col items-center justify-center border-t border-border bg-card px-5 py-5 text-center lg:col-span-4 lg:border-t-0 lg:px-8">
            <p className="font-mono text-xs font-medium uppercase tracking-[0.08em] text-muted-foreground">
              Live UPI collection slip
            </p>

            <p
              key={`${selectedCustomer.id}-${selectedCustomer.balance}`}
              className="ledger-settle mt-1 text-sm font-semibold text-foreground"
            >
              {selectedCustomer.name} ·{" "}
              <span className="font-mono tabular-nums">
                {formatCurrency(selectedCustomer.balance)}
              </span>
            </p>

            <div className="mt-3 rounded-lg border border-border bg-white p-2.5">
              <QRCode
                value={upiUri}
                size={118}
                bgColor="#ffffff"
                fgColor="#111111"
                title={`Sample UPI QR for ${selectedCustomer.name}`}
              />
            </div>

            <p className="mt-2.5 max-w-full truncate font-mono text-xs text-muted-foreground">
              upi://pay?pa={SAMPLE_SHOP_UPI}&amp;am={selectedCustomer.balance}
            </p>

            <button
              type="button"
              onClick={handleCopyUpi}
              className="mt-2.5 inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border bg-background px-4 py-2 text-xs font-semibold text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              {copiedUri ? (
                <>
                  <Check
                    className="h-3.5 w-3.5 text-positive"
                    aria-hidden="true"
                  />
                  UPI link copied
                </>
              ) : (
                <>
                  <Copy
                    className="h-3.5 w-3.5 text-muted-foreground"
                    aria-hidden="true"
                  />
                  Share UPI link
                </>
              )}
            </button>

            <p className="mt-2 max-w-[26ch] text-xs leading-relaxed text-muted-foreground">
              Sample QR only. Payment receipt is recorded manually when money
              arrives.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
