import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import type { Transaction } from "@/lib/api";
import { TransactionItem } from "./TransactionItem";
import { EmptyTransactions } from "./EmptyTransactions";

interface TransactionListProps {
  loading: boolean;
  transactions: (Transaction & { runningBalance?: number })[];
  hasActiveFilter?: boolean;
  hasMore?: boolean;
  onClearFilters?: () => void;
  onEdit: (tx: Transaction) => void;
  onDelete: (id: string) => void;
  onAdd: () => void;
}

export function TransactionList({
  loading,
  transactions,
  hasActiveFilter = false,
  hasMore = false,
  onClearFilters,
  onEdit,
  onDelete,
  onAdd,
}: TransactionListProps) {
  if (loading) {
    return (
      <div className="divide-y divide-border/40">
        {[...Array(5)].map((_, i) => (
          <div key={i} className="flex items-center gap-4 px-5 py-3.5">
            <Skeleton className="w-8 h-8 rounded-lg shrink-0" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-3.5 w-16" />
              <Skeleton className="h-2.5 w-32" />
            </div>
            <Skeleton className="h-5 w-20" />
          </div>
        ))}
      </div>
    );
  }

  if (!transactions.length) {
    if (hasActiveFilter) {
      return (
        <div className="flex flex-col items-center justify-center py-12 px-6 text-center">
          <p className="text-sm font-semibold text-foreground mb-1">
            {hasMore ? "No matches in loaded entries" : "No matching transactions"}
          </p>
          <p className="text-xs text-muted-foreground mb-4">
            {hasMore ? "Load older entries to continue searching." : "Try clearing your search or type filter to see all entries."}
          </p>
          {onClearFilters && (
            <Button variant="outline" size="sm" onClick={onClearFilters}>
              Clear filters
            </Button>
          )}
        </div>
      );
    }
    return <EmptyTransactions onAdd={onAdd} />;
  }

  return (
    <div className="divide-y divide-border/40">
      {transactions.map((tx) => (
        <TransactionItem
          key={tx.id}
          transaction={tx}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      ))}
    </div>
  );
}