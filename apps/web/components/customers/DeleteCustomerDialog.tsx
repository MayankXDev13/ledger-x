"use client";

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useCustomerTransactions } from "@/hooks/useTransactions";
import { useDeleteCustomer } from "@/hooks/useCustomers";
import { useExportTransactions } from "@/hooks/useDataPortability";
import type { Customer } from "@/lib/api";
import { formatCurrency } from "@/lib/format";

export function DeleteCustomerDialog({
  customer,
  onClose,
  onDeleted,
}: {
  customer?: Customer;
  onClose: () => void;
  onDeleted?: () => void;
}) {
  const ledger = useCustomerTransactions(customer?.id ?? "", { pageSize: 1 });
  const remove = useDeleteCustomer();
  const csv = useExportTransactions(customer?.id);
  if (!customer) return null;

  const totals = ledger.data;
  const balance = totals && totals.totalCredit - totals.totalDebit;
  const busy = remove.isPending || csv.isPending;

  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="break-all">Remove {customer.name}?</AlertDialogTitle>
          <AlertDialogDescription className="space-y-3" asChild>
            <div>
              <p className="font-semibold text-foreground">
                {customer.phone} ·{" "}
                {ledger.isLoading
                  ? "Checking balance…"
                  : ledger.isError || balance === undefined || !Number.isFinite(balance)
                    ? "Balance unavailable"
                    : `${totals?.total} ${totals?.total === 1 ? "entry" : "entries"} · ${formatCurrency(balance)} ${balance < 0 ? "advance" : "due"}`}
              </p>
              <p>
                This removes the customer and all their entries from your active ledger and CSV
                exports. Your totals will change. You can’t undo this in the app.
              </p>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        {customer.isSample ? (
          <p className="text-sm text-muted-foreground">Sample entries are excluded from CSV exports.</p>
        ) : (
          <Button variant="outline" className="min-h-11" disabled={busy} onClick={() => csv.mutate()}>
            {csv.isPending ? "Exporting…" : "Export entries first"}
          </Button>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel className="min-h-11" disabled={busy}>
            Cancel
          </AlertDialogCancel>
          <Button
            variant="destructive"
            className="min-h-11"
            disabled={busy || ledger.isLoading}
            onClick={() =>
              remove.mutate(customer.id, {
                onSuccess: () => {
                  onClose();
                  onDeleted?.();
                },
              })
            }
          >
            {remove.isPending ? "Removing…" : "Remove customer"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
