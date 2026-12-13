"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Pencil, Trash2 } from "lucide-react";
import type { Customer } from "@/lib/api";
import { cn } from "@/lib/utils";
import { avatarGradient } from "@/lib/avatar";
import { formatBalance, formatCurrency } from "@/lib/format";
import { oldestUnpaidLabel } from "@/lib/labels";
import { balanceTone } from "@/lib/money";

interface CustomerCardProps {
  customer: Customer;
  balancesLoading: boolean;
  balance?: { outstanding: number; ageDays: number | null };
  onEdit: (customer: Customer) => void;
  onDelete: (id: string) => void;
}

export default function CustomerCard({
  customer,
  balance,
  balancesLoading,
  onEdit,
  onDelete,
}: CustomerCardProps) {
  const suffix = customer.phone.replace(/\D/g, "").slice(-4);
  const gradient = avatarGradient(customer.name);
  const outstanding = balance?.outstanding ?? 0;
  const isReceivable = outstanding > 0;
  const isPayable = outstanding < 0;

  return (
    <div className="relative rounded-xl border border-border bg-card transition-colors hover:border-brand/50">
      <Link
        href={`/customers/detail?id=${customer.id}`}
        className="flex h-full flex-col gap-3 rounded-xl p-3 focus-visible:outline-2 focus-visible:outline-ring sm:p-4"
      >
        <div className="flex items-center gap-3 pr-24">
          <div
            className={cn(
              "hidden min-[360px]:flex size-10 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br text-lg font-bold text-white",
              gradient,
            )}
            aria-hidden="true"
          >
            {customer.name.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <h2 className="truncate text-base font-semibold" title={customer.name}>
              {customer.name}
            </h2>
            <p className="text-xs text-muted-foreground tabular-nums">
              •••• {suffix}
              {customer.isSample && " · Sample"}
            </p>
          </div>
        </div>
        <div className="mt-auto flex flex-wrap items-baseline justify-between gap-x-2 border-t border-border pt-2 text-sm text-muted-foreground">
          {!balance ? (
            <span>{balancesLoading ? "Loading balance…" : "Balance unavailable"}</span>
          ) : isReceivable ? (
            <>
              <span className="text-lg font-bold tabular-nums text-foreground">
                {formatCurrency(outstanding)} <span className="text-sm font-medium">due</span>
              </span>
              {balance.ageDays !== null && (
                <span
                  className={cn(
                    "text-xs",
                    balanceTone(balance.ageDays) === "danger" && "text-destructive",
                  )}
                >
                  {oldestUnpaidLabel(balance.ageDays)}
                </span>
              )}
            </>
          ) : isPayable ? (
            <>
              <span className="text-lg font-bold tabular-nums text-positive">
                {formatBalance(outstanding)}
              </span>
              <span>Advance · Payable</span>
            </>
          ) : (
            <span className="leading-7">Settled</span>
          )}
        </div>
      </Link>

      <div className="absolute right-2 top-3 flex sm:right-3 sm:top-4">
        <Button
          variant="ghost"
          size="icon"
          className="size-11 text-muted-foreground hover:text-foreground hover:bg-muted"
          onClick={() => onEdit(customer)}
          aria-label={`Edit ${customer.name}, phone ending ${suffix}`}
        >
          <Pencil className="w-3.5 h-3.5" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="size-11 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
          onClick={() => onDelete(customer.id)}
          aria-label={`Delete ${customer.name}, phone ending ${suffix}`}
        >
          <Trash2 className="w-3.5 h-3.5" />
        </Button>
      </div>
    </div>
  );
}
