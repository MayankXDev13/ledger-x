"use client";

import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { format } from "date-fns";
import {
  CalendarRange,
  FileText,
  Printer,
  CheckCircle2,
  Calendar as CalendarIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { BrandLogo } from "@/components/BrandLogo";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

import { useStatement } from "@/hooks/useStatement";
import { QueryErrorState } from "@/components/QueryErrorState";
import { paymentMethodLabel } from "@/lib/payments";
import { formatBalance, formatCurrency } from "@/lib/format";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";


function parseCalendarDate(value: string): Date | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (dateOnly) {
    const year = Number(dateOnly[1]);
    const month = Number(dateOnly[2]);
    const day = Number(dateOnly[3]);
    const local = new Date(year, month - 1, day);
    if (
      local.getFullYear() === year &&
      local.getMonth() === month - 1 &&
      local.getDate() === day
    ) {
      return local;
    }
    return null;
  }
  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function sanitizeQueryDate(value: string | null): string {
  if (!value) return "";
  const parsed = parseCalendarDate(value);
  return parsed ? format(parsed, "yyyy-MM-dd") : "";
}

export function StatementView() {
  const searchParams = useSearchParams();
  const customerId = searchParams.get("id") ?? "";

  const initialStart = sanitizeQueryDate(searchParams.get("start"));
  const initialEnd = sanitizeQueryDate(searchParams.get("end"));

  const [start, setStart] = useState(initialStart);
  const [end, setEnd] = useState(initialEnd);
  const [applied, setApplied] = useState({
    start: initialStart,
    end: initialEnd,
  });
  const [periodError, setPeriodError] = useState<string | null>(null);

  /** Applies the period, refusing a range whose start is after its end. */
  const applyPeriod = () => {
    if (start && end && start > end) {
      setPeriodError("The start date must be on or before the end date.");
      return;
    }
    setPeriodError(null);
    setApplied({ start, end });
  };

  const {
    data: statement,
    isLoading,
    isError,
    refetch,
  } = useStatement(customerId, {
    start: applied.start || undefined,
    end: applied.end || undefined,
  });

  const hasEntries = (statement?.entries.length ?? 0) > 0;

  const startDate = useMemo(() => parseCalendarDate(start), [start]);
  const endDate = useMemo(() => parseCalendarDate(end), [end]);

  const periodLabel = useMemo(() => {
    const appliedStartDate = parseCalendarDate(applied.start);
    const appliedEndDate = parseCalendarDate(applied.end);
    if (appliedStartDate && appliedEndDate) {
      return `${format(appliedStartDate, "dd MMM yyyy")} – ${format(
        appliedEndDate,
        "dd MMM yyyy",
      )}`;
    }
    if (appliedStartDate) {
      return `From ${format(appliedStartDate, "dd MMM yyyy")}`;
    }
    if (appliedEndDate) {
      return `Until ${format(appliedEndDate, "dd MMM yyyy")}`;
    }
    return "All transactions";
  }, [applied]);

  return (
    <div className="flex flex-col gap-5 p-4 sm:p-6 lg:p-8 max-w-4xl mx-auto w-full pb-24 lg:pb-8 fade-up">
      {/* Screen-only toolbar */}
      <div className="print:hidden flex flex-col gap-3">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink asChild>
                <Link href={`/customers/detail?id=${customerId}`} className="text-xs">
                  Customer
                </Link>
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage className="text-xs font-medium">Statement</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-foreground tracking-tight flex items-center gap-2">
              <FileText className="w-5 h-5 text-primary" />
              Account statement
            </h1>
          </div>
          <Button
            onClick={() => window.print()}
            disabled={!statement}
            className="gap-2 bg-gradient-brand text-primary-foreground font-semibold h-9"
          >
            <Printer className="w-4 h-4" />
            Print / Save PDF
          </Button>
        </div>

        {/* Period filter */}
        <form
          className="flex flex-wrap items-end gap-3 rounded-xl border border-border/60 bg-card p-4"
          onSubmit={(event) => {
            event.preventDefault();
            applyPeriod();
          }}
        >
          <div className="space-y-1.5 w-full min-w-0 sm:w-auto">
            <Label htmlFor="statement-start" className="text-xs font-semibold">
              Start date
            </Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  id="statement-start"
                  variant="outline"
                  data-empty={!start}
                  className="w-48 justify-start text-left font-normal h-9 bg-muted/20 border-border/50 data-[empty=true]:text-muted-foreground text-xs"
                >
                  <CalendarIcon className="mr-2 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                  {startDate ? (
                    format(startDate, "PPP")
                  ) : (
                    <span>Pick a date</span>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={startDate ?? undefined}
                  onSelect={(date) => {
                    setStart(date ? format(date, "yyyy-MM-dd") : "");
                  }}
                  autoFocus
                />
              </PopoverContent>
            </Popover>
          </div>
          <div className="space-y-1.5 w-full min-w-0 sm:w-auto">
            <Label htmlFor="statement-end" className="text-xs font-semibold">
              End date
            </Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  id="statement-end"
                  variant="outline"
                  data-empty={!end}
                  className="w-48 justify-start text-left font-normal h-9 bg-muted/20 border-border/50 data-[empty=true]:text-muted-foreground text-xs"
                >
                  <CalendarIcon className="mr-2 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                  {endDate ? (
                    format(endDate, "PPP")
                  ) : (
                    <span>Pick a date</span>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={endDate ?? undefined}
                  onSelect={(date) => {
                    setEnd(date ? format(date, "yyyy-MM-dd") : "");
                  }}
                  autoFocus
                />
              </PopoverContent>
            </Popover>
          </div>
          <Button
            type="submit"
            variant="outline"
            size="sm"
            className="h-9 gap-1.5 text-xs"
          >
            <CalendarRange className="w-3.5 h-3.5" aria-hidden="true" />
            Apply
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-9 text-xs"
            onClick={() => {
              setStart("");
              setEnd("");
              setPeriodError(null);
              setApplied({ start: "", end: "" });
            }}
          >
            Clear
          </Button>
          {periodError ? (
            <p
              id="statement-period-error"
              role="alert"
              className="w-full text-xs font-medium text-destructive"
            >
              {periodError}
            </p>
          ) : null}
        </form>
      </div>

      {/* Printable document */}
      <div className="statement-document rounded-xl border border-border bg-card p-6 sm:p-8 print:border-0 print:p-0">
        <div className="flex flex-wrap items-start justify-between gap-6 pb-5 border-b border-border">
          <div className="flex items-center gap-3">
            <BrandLogo size={34} className="shrink-0" />
            <div>
              <p className="text-lg font-bold text-foreground tracking-tight leading-tight">
                Ledger<span className="text-brand-text">-X</span>
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Customer account statement
              </p>
            </div>
          </div>
          <div className="w-full min-w-0 text-right sm:w-auto">
            <p className="text-xs text-muted-foreground">Statement period</p>
            <p className="text-sm font-semibold text-foreground">
              {periodLabel}
            </p>
            <p className="text-xs text-muted-foreground mt-1 whitespace-nowrap">
              Generated {format(new Date(), "dd MMM yyyy, h:mm a")}
            </p>
          </div>
        </div>

        {isLoading ? (
          <div className="space-y-3 py-6">
            <Skeleton className="h-6 w-40" />
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-32 w-full" />
          </div>
        ) : isError ? (
          <div className="py-8">
            <QueryErrorState
              title="Could not load statement"
              message="The statement did not load. Please try again."
              onRetry={() => refetch()}
            />
          </div>
        ) : !statement ? (
          <div className="py-14 text-center">
            <p className="text-sm text-muted-foreground">
              No statement available for this customer.
            </p>
          </div>
        ) : (
          <>
            {/* Customer block */}
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 py-5">
              <div>
                <p className="text-xs uppercase tracking-widest text-muted-foreground">
                  Customer
                </p>
                <p className="text-base font-bold text-foreground mt-0.5">
                  {statement.customer.name}
                </p>
                <p className="text-xs text-muted-foreground">
                  {statement.customer.phone}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-x-8 gap-y-1 text-right">
                <span className="text-xs text-muted-foreground">
                  Opening balance
                </span>
                <span className="text-xs font-semibold text-foreground tabular-nums">
                  {formatBalance(statement.openingBalance)}
                  {statement.openingBalance < 0 ? " (Advance)" : ""}
                </span>
                <span className="text-xs text-muted-foreground">
                  Total credit
                </span>
                <span className="text-xs font-semibold text-foreground tabular-nums">
                  {formatCurrency(statement.totalCredit)}
                </span>
                <span className="text-xs text-muted-foreground">
                  Total paid
                </span>
                <span className="text-xs font-semibold text-positive tabular-nums">
                  {formatCurrency(statement.totalDebit)}
                </span>
                <span className="text-xs font-semibold text-foreground">
                  Closing balance
                </span>
                <span className="text-sm font-bold text-foreground tabular-nums">
                  {formatBalance(statement.closingBalance)}
                  {statement.closingBalance > 0
                    ? " (Receivable)"
                    : statement.closingBalance < 0
                      ? " (Advance)"
                      : " (Settled)"}
                </span>
              </div>
            </div>

            {/* Entries */}
            <ul aria-label="Statement entries" className="divide-y rounded-lg border sm:hidden print:hidden">
              {statement.entries.map(entry => (
                <li key={entry.id} className="p-3 space-y-1 text-sm">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-2 font-semibold">
                    <span>{entry.type === "credit" ? "Credit given" : "Payment received"}</span>
                    <span className="tabular-nums">{entry.type === "credit" ? "+" : "−"}{formatCurrency(entry.amount)}</span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {format(new Date(entry.date), "dd MMM yyyy")}
                    {entry.paymentMethod && ` · ${paymentMethodLabel(entry.paymentMethod)}`}
                  </p>
                  {entry.note && <p className="[overflow-wrap:anywhere]">{entry.note}</p>}
                  <p className="text-xs">Balance after <strong>{formatBalance(entry.runningBalance)}{entry.runningBalance < 0 && " (advance)"}</strong></p>
                </li>
              ))}
              {!hasEntries && <li className="p-4 text-sm">No transactions in this period.</li>}
            </ul>
            <div role="region" aria-label="Statement entries" tabIndex={0} className="hidden sm:block print:block rounded-lg border border-border overflow-x-auto print:overflow-visible">
              <table className="w-full min-w-[520px] text-left text-xs">
                <thead className="bg-muted/40">
                  <tr className="text-xs uppercase tracking-wider text-muted-foreground">
                    <th scope="col" className="px-3 py-2 font-semibold">Date</th>
                    <th scope="col" className="px-3 py-2 font-semibold">Description</th>
                    <th scope="col" className="px-3 py-2 font-semibold text-right">
                      Credit
                    </th>
                    <th scope="col" className="px-3 py-2 font-semibold text-right">Paid</th>
                    <th scope="col" className="px-3 py-2 font-semibold text-right">
                      Balance
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {hasEntries ? (
                    statement.entries.map((entry) => {
                      const method = paymentMethodLabel(entry.paymentMethod);
                      return (
                        <tr key={entry.id} className="align-top">
                          <td className="px-3 py-2.5 text-muted-foreground whitespace-nowrap">
                            {format(new Date(entry.date), "dd MMM yyyy")}
                          </td>
                          <td className="px-3 py-2.5">
                            <span className="text-foreground">
                              {entry.note ||
                                (entry.type === "credit"
                                  ? "Credit"
                                  : "Payment")}
                            </span>
                            {method && (
                              <Badge
                                variant="outline"
                                className="ml-2 text-xs px-1.5 py-0 h-4 font-semibold bg-positive/10 text-positive border-positive/25"
                              >
                                {method}
                              </Badge>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums text-foreground">
                            {entry.type === "credit"
                              ? formatCurrency(entry.amount)
                              : "—"}
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums text-positive">
                            {entry.type === "debit"
                              ? formatCurrency(entry.amount)
                              : "—"}
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums font-semibold text-foreground">
                            {formatBalance(entry.runningBalance)}
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-3 py-10 text-center text-muted-foreground"
                      >
                        <CheckCircle2 className="w-5 h-5 mx-auto mb-2 opacity-40" />
                        No transactions in this period.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <p className="text-xs text-muted-foreground mt-4">
              Balances are computed over the customer&apos;s full history.
              Soft-deleted entries are excluded. This statement is generated by
              Ledger-X and is not a tax invoice.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
