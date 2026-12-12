"use client";

import { useMemo, useState } from "react";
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

  const filtered =
    customers?.filter(
      (c) => c.name.toLowerCase().includes(search.toLowerCase()) || c.phone.includes(search),
    ) ?? [];

  const handleEdit = (customer: Customer) => {
    setEditingCustomer(customer);
    setDialogOpen(true);
  };

  return (
    <>
      <div className="flex flex-col gap-5 p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto fade-up pb-40 lg:pb-8">
        <CustomersHeader
          total={customers?.length ?? 0}
          onAdd={() => {
            setEditingCustomer(null);
            setDialogOpen(true);
          }}
        />

        {/* Search row */}
        <div className="flex gap-3">
          <div className="flex-1">
            <CustomerSearch value={search} onChange={setSearch} />
          </div>
        </div>

        {/* Results count */}
        {search && !isLoading && (
          <p className="text-xs text-muted-foreground -mt-2">
            {filtered.length} result{filtered.length !== 1 ? "s" : ""} for &ldquo;{search}&rdquo;
          </p>
        )}

        {(balanceQuery.isError || (incomplete && !balanceQuery.isLoading)) && (
          <div
            role="status"
            className="flex items-center justify-between gap-3 rounded-lg border p-3 text-sm"
          >
            {balancesData && !incomplete ? "Some balances may be outdated." : "Some balances are unavailable."}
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
        ) : filtered.length > 0 || isLoading ? (
          <CustomerGrid
            customers={filtered}
            balances={balances}
            balancesLoading={balanceQuery.isLoading}
            isLoading={isLoading}
            onEdit={handleEdit}
            onDelete={setDeletingId}
          />
        ) : (
          <EmptyCustomers
            search={search}
            onAdd={() => {
              setEditingCustomer(null);
              setDialogOpen(true);
            }}
          />
        )}
      </div>
      {/* Mobile FAB — positioned above MobileBottomNav so bottom navigation remains reachable. */}
      <div className="lg:hidden fixed bottom-[calc(4rem+env(safe-area-inset-bottom,0px))] left-0 right-0 px-4 py-3 bg-background/90 backdrop-blur-xl border-t border-border z-30">
        <Button
          className="w-full h-12 gap-2 bg-gradient-brand text-primary-foreground font-bold text-sm shadow-lg shadow-primary/20"
          onClick={() => {
            setEditingCustomer(null);
            setDialogOpen(true);
          }}
          id="mobile-add-customer"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          Add Customer
        </Button>
      </div>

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
