import { Command } from "cmdk";
import Link from "next/link";
import { Search, ChevronRight } from "lucide-react";
import { useState } from "react";
import { balanceStatus, customerMatcher } from "@ledger-x/ledger-cache/customers";
import { Button } from "@/components/ui/button";
import { useCustomers } from "@/hooks/useCustomers";
import { formatCurrency } from "@/lib/format";
import type { Customer } from "@/lib/api";

export function CustomerPicker({
  balances,
  onSelect,
}: {
  balances?: Record<string, { outstanding: number }>;
  onSelect: (customer: Customer) => void;
}) {
  const { data, isLoading, isError, refetch } = useCustomers();
  const [query, setQuery] = useState("");

  if (isLoading) return <p role="status">Loading customers…</p>;
  if (isError) {
    return (
      <div role="alert">
        <p>Could not load your customers.</p>
        <Button className="mt-3 min-h-11" variant="outline" onClick={() => refetch()}>
          Retry
        </Button>
      </div>
    );
  }
  if (!data?.length) {
    return (
      <div>
        <p>Add a customer before recording an entry.</p>
        <Button asChild className="mt-3 min-h-11">
          <Link href="/customers">Go to customers</Link>
        </Button>
      </div>
    );
  }

  return (
    <Command className="min-w-0 w-full" label="Choose a customer" shouldFilter={false}>
      <div className="flex items-center gap-2 rounded-lg border bg-background px-3 focus-within:border-ring">
        <Search className="size-4 text-muted-foreground" aria-hidden="true" />
        <Command.Input
          autoFocus
          value={query}
          onValueChange={setQuery}
          placeholder="Search by name or phone"
          className="h-11 min-w-0 flex-1 text-base outline-none placeholder:text-muted-foreground"
        />
      </div>
      <Command.List className="mt-2 max-h-[50dvh] overflow-y-auto overscroll-contain">
        <Command.Empty className="py-6 text-center text-muted-foreground">
          No matching customers
        </Command.Empty>
        {data.filter(customerMatcher(query)).map((customer) => {
          const current = balances?.[customer.id]?.outstanding;
          return (
            <Command.Item
              key={customer.id}
              value={customer.id}
              onSelect={() => onSelect(customer)}
              className="flex cursor-pointer items-center gap-2 rounded-lg p-3 data-[selected=true]:bg-muted"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-base font-semibold">{customer.name}</p>
                <p className="text-xs text-muted-foreground [overflow-wrap:anywhere]">
                  {customer.phone}
                  {customer.isSample && " · Sample"}
                </p>
              </div>
              {current !== undefined && Number.isFinite(current) && (
                <div className="text-right">
                  {current !== 0 && (
                    <p className="font-semibold tabular-nums">{formatCurrency(current)}</p>
                  )}
                  <p className="text-xs text-muted-foreground">{balanceStatus(current)}</p>
                </div>
              )}
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            </Command.Item>
          );
        })}
      </Command.List>
    </Command>
  );
}
