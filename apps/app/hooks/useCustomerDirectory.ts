import { useMemo } from "react";
import type { Customer } from "@/lib/api";
import { projectBalances } from "@/lib/balance-projection";
import { useCustomerBalances, useCustomers } from "./useCustomers";
import { useOfflineQueue } from "./useOfflineQueue";

export function useCustomerDirectory(enabled: boolean) {
  const customersQuery = useCustomers(enabled);
  const balancesQuery = useCustomerBalances(enabled);
  const { pendingCustomers, queuedEntries, isOnline } = useOfflineQueue();

  const customers = useMemo<Customer[]>(() => {
    const server = customersQuery.data ?? [];
    const seen = new Set(server.map((customer) => customer.id));
    const local = pendingCustomers
      .filter((customer) => !seen.has(customer.id))
      .map((customer) => ({ ...customer, userId: "" }));
    return [...local, ...server];
  }, [customersQuery.data, pendingCustomers]);
  const { balances } = useMemo(
    () => projectBalances(balancesQuery.data, pendingCustomers, queuedEntries),
    [balancesQuery.data, pendingCustomers, queuedEntries],
  );
  return { customersQuery, balancesQuery, customers, balances, isOnline };
}
