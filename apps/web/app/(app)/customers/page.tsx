"use client";

import { useMemo, useState } from "react";
import {
  balanceFilters,
  balanceStatus,
  customerMatcher,
  type BalanceFilter,
} from "@ledger-x/ledger-cache/customers";
import { useCustomers, useCustomerBalances } from "@/hooks/useCustomers";
import { useCollection } from "@/hooks/useCollection";
import { useFeatureFlags } from "@/hooks/useFeatureFlags";
import { QueryErrorState } from "@/components/QueryErrorState";
import { CustomerDialog } from "@/components/customers/CustomerDialog";
import { CustomersHeader } from "@/components/customers/CustomersHeader";
import { CustomerSearch } from "@/components/customers/CustomerSearch";
import { CustomerGrid } from "@/components/customers/CustomerGrid";
import { EmptyCustomers } from "@/components/customers/EmptyCustomers";
import { DeleteCustomerDialog } from "@/components/customers/DeleteCustomerDialog";
import type { Customer } from "@/lib/api";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function CustomersPage() {
  const { data: customers, isLoading, isError, refetch } = useCustomers();
  const balanceQuery = useCustomerBalances();
  const balancesData = balanceQuery.data;
  const { isEnabled } = useFeatureFlags();
  const { data: collectionData } = useCollection(
    "amount",
    !balancesData && isEnabled("collection"),
  );

  const balances = useMemo(() => {
    const map = new Map<string, { outstanding: number; ageDays: number | null }>();
    if (balancesData) {
      for (const [customerId, val] of Object.entries(balancesData)) {
        if (Number.isFinite(val?.outstanding)) map.set(customerId, val);
      }
    } else if (collectionData?.data) {
      for (const row of collectionData.data) {
        map.set(row.customerId, {
          outstanding: row.outstanding,
          ageDays: row.ageDays,
        });
      }
    }
    return map;
  }, [balancesData, collectionData]);

  const incomplete = customers?.some((customer) => !balances.has(customer.id));
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [filter, setFilter] = useState<BalanceFilter>("All");
  const matches = customerMatcher(search);
  const filtered =
    customers?.filter(
      (customer) =>
        matches(customer) &&
        (filter === "All" || balanceStatus(balances.get(customer.id)?.outstanding) === filter),
    ) ?? [];
  const hasCustomers = !!customers?.length;
  const waitingForBalances = filter !== "All" && balanceQuery.isLoading;
  const addCustomer = () => {
    setEditingCustomer(null);
    setDialogOpen(true);
  };

  const handleEdit = (customer: Customer) => {
    setEditingCustomer(customer);
    setDialogOpen(true);
  };

  return (
    <>
      <div className="flex flex-col gap-5 p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto pb-40 sm:pb-40 lg:pb-8">
        <CustomersHeader total={customers?.length} shown={filtered.length} onAdd={addCustomer} />

        {hasCustomers && (
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-5">
            <div className="min-w-0 flex-1">
              <CustomerSearch value={search} onChange={setSearch} />
            </div>
            <div
              role="group"
              aria-label="Filter by balance"
              className="flex justify-between border-b border-border sm:gap-1"
            >
              {balanceFilters.map((option) => (
                <button
                  key={option}
                  aria-pressed={filter === option}
                  onClick={() => setFilter(option)}
                  className="min-h-11 flex-1 border-b-2 border-transparent px-2 text-sm font-medium text-muted-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring aria-pressed:border-brand aria-pressed:font-bold aria-pressed:text-brand-text sm:px-3"
                >
                  {option}
                </button>
              ))}
            </div>
          </div>
        )}

        {(balanceQuery.isError || (incomplete && !balanceQuery.isLoading)) && (
          <div
            role="status"
            className="flex items-center justify-between gap-3 rounded-lg border p-3 text-sm"
          >
            {balancesData && !incomplete
              ? "Some balances may be outdated."
              : "Some balances are unavailable."}
            <Button variant="outline" className="min-h-11" onClick={() => balanceQuery.refetch()}>
              Retry
            </Button>
          </div>
        )}
        {isError ? (
          <QueryErrorState
            title="Could not load your customers"
            message="The customer list did not load. Nothing has been changed."
            onRetry={() => refetch()}
          />
        ) : filtered.length > 0 || isLoading || waitingForBalances ? (
          <CustomerGrid
            customers={filtered}
            balances={balances}
            balancesLoading={balanceQuery.isLoading}
            isLoading={isLoading || waitingForBalances}
            onEdit={handleEdit}
            onDelete={setDeletingId}
          />
        ) : (
          <EmptyCustomers
            filtered={hasCustomers}
            onReset={() => {
              setSearch("");
              setFilter("All");
            }}
            onAdd={addCustomer}
          />
        )}
      </div>
      {hasCustomers && (
        <div className="lg:hidden fixed bottom-[calc(4rem+env(safe-area-inset-bottom,0px))] inset-x-0 px-4 py-3 bg-background border-t border-border z-30">
          <Button
            className="w-full h-12 gap-2 font-bold"
            onClick={addCustomer}
            id="mobile-add-customer"
          >
            <Plus aria-hidden="true" />
            Add Customer
          </Button>
        </div>
      )}

      <CustomerDialog
        open={dialogOpen}
        onClose={() => {
          setDialogOpen(false);
          setEditingCustomer(null);
        }}
        customer={editingCustomer}
      />

      <DeleteCustomerDialog
        customer={customers?.find((c) => c.id === deletingId)}
        onClose={() => setDeletingId(null)}
      />
    </>
  );
}
