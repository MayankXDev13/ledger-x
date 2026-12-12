"use client";

import { format } from "date-fns";
import { MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Transaction } from "@/lib/api";
import { cn } from "@/lib/utils";
import { paymentMethodLabel } from "@/lib/payments";
import { formatBalance, formatCurrency } from "@/lib/format";
import { moneyPresentation, moneyTextClass } from "@/lib/money";

interface TransactionItemProps {
  transaction: Transaction;
  onEdit: (tx: Transaction) => void;
  onDelete: (id: string) => void;
}

export function TransactionItem({ transaction: tx, onEdit, onDelete }: TransactionItemProps) {
  const money = moneyPresentation(tx);
  const method = paymentMethodLabel(tx.paymentMethod);
  const date = format(new Date(tx.createdAt), "d MMM yyyy · h:mm a");
  const amount = money.sign + formatCurrency(tx.amount);

  return (
    <div
      className={cn(
        "grid grid-cols-[1fr_auto] items-center gap-x-2 gap-y-1 px-3 sm:px-5 py-3",
        money.tone === "paid" && "bg-positive/[0.06]",
      )}
    >
      <div className="flex flex-wrap justify-between items-baseline gap-x-2">
        <span className="text-sm font-semibold">
          {money.label}
          {method && ` · ${method}`}
          {tx.isSample && " · Sample"}
        </span>
        <span
          className={cn("font-bold tabular-nums whitespace-nowrap", moneyTextClass(money.tone))}
        >
          {amount}
        </span>
      </div>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="size-11"
            aria-label={`Actions for ${money.label}, ${amount}, ${date}`}
          >
            <MoreHorizontal aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem className="min-h-11" onSelect={() => onEdit(tx)}>
            <Pencil /> Edit transaction
          </DropdownMenuItem>
          <DropdownMenuItem className="min-h-11 text-destructive" onSelect={() => onDelete(tx.id)}>
            <Trash2 /> Delete transaction
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {tx.note && <p className="col-span-2 text-sm [overflow-wrap:anywhere]">{tx.note}</p>}
      <div className="col-span-2 flex flex-wrap justify-between gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <time dateTime={tx.createdAt}>{date}</time>
        {tx.runningBalance !== undefined && (
          <span>
            Balance after{" "}
            <strong className="text-foreground tabular-nums">
              {formatBalance(tx.runningBalance)}
              {tx.runningBalance < 0 && " (advance)"}
            </strong>
          </span>
        )}
      </div>
    </div>
  );
}
