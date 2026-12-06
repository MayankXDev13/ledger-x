"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { customersApi } from "@/lib/api";
import { toast } from "sonner";
import { dashboardKeys } from "./useDashboard";
import { collectionKeys } from "./useCollection";
import { statementKeys } from "./useStatement";
import { transactionKeys } from "./useTransactions";
import { formatApiError } from "@/lib/api-error";

export const customerKeys = {
  all: ["customers"] as const,
  lists: () => [...customerKeys.all, "list"] as const,
  balances: () => [...customerKeys.all, "balances"] as const,
  detail: (id: string) => [...customerKeys.all, "detail", id] as const,
};

/**
 * Keep customer balances in sync with writes from other tabs or devices on the
 * same cadence as the dashboard, so the customer views never lag behind it.
 */
const CUSTOMER_POLL_INTERVAL = 10_000;

export function useCustomers(enabled = true) {
  return useQuery({
    queryKey: customerKeys.lists(),
    queryFn: customersApi.list,
    enabled,
    refetchOnWindowFocus: true,
  });
}

export function useCustomerBalances() {
  return useQuery({
    queryKey: customerKeys.balances(),
    queryFn: customersApi.balances,
    refetchInterval: CUSTOMER_POLL_INTERVAL,
    refetchOnWindowFocus: true,
  });
}

export function useCustomer(id: string) {
  return useQuery({
    queryKey: customerKeys.detail(id),
    queryFn: () => customersApi.get(id),
    enabled: !!id,
    refetchOnWindowFocus: true,
  });
}

export function useCreateCustomer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: customersApi.create,
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: customerKeys.lists() }),
        qc.invalidateQueries({ queryKey: customerKeys.balances() }),
        qc.invalidateQueries({ queryKey: dashboardKeys.all }),
        qc.invalidateQueries({ queryKey: collectionKeys.all }),
      ]);
      toast.success("Customer created successfully");
    },
    onError: (err: Error) => toast.error(formatApiError(err)),
  });
}

export function useUpdateCustomer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: { name?: string; phone?: string } }) =>
      customersApi.update(id, data),
    onSuccess: async (_, { id }) => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: customerKeys.lists() }),
        qc.invalidateQueries({ queryKey: customerKeys.balances() }),
        qc.invalidateQueries({ queryKey: customerKeys.detail(id) }),
        qc.invalidateQueries({ queryKey: dashboardKeys.all }),
        qc.invalidateQueries({ queryKey: collectionKeys.all }),
        qc.invalidateQueries({ queryKey: statementKeys.all }),
      ]);
      toast.success("Customer updated");
    },
    onError: (err: Error) => toast.error(formatApiError(err)),
  });
}

export function useDeleteCustomer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: customersApi.delete,
    onSuccess: async (_, id) => {
      // The list, the deleted customer's own detail view, balances, transactions,
      // statements, and dashboard counters all hold stale data after a delete.
      qc.removeQueries({ queryKey: customerKeys.detail(id) });
      await Promise.all([
        qc.invalidateQueries({ queryKey: customerKeys.lists() }),
        qc.invalidateQueries({ queryKey: customerKeys.balances() }),
        qc.invalidateQueries({ queryKey: transactionKeys.all }),
        qc.invalidateQueries({ queryKey: statementKeys.all }),
        qc.invalidateQueries({ queryKey: dashboardKeys.all }),
        qc.invalidateQueries({ queryKey: collectionKeys.all }),
      ]);
      toast.success("Customer deleted");
    },
    onError: (err: Error) => toast.error(formatApiError(err)),
  });
}
