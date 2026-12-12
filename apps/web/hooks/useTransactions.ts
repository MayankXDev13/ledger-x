"use client";

import {
  useQuery,
  useMutation,
  useInfiniteQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { transactionKeys } from "@ledger-x/ledger-cache/keys";
import { reconcileTransactions, trackMutation } from "@ledger-x/ledger-cache";
import { transactionsApi } from "@/lib/api";
import { formatApiError } from "@/lib/api-error";
import { toast } from "sonner";

/**
 * Match the dashboard's polling cadence so a customer's ledger refreshes
 * automatically when entries arrive from another tab or device.
 */
const TRANSACTIONS_POLL_INTERVAL = 10_000;

export { transactionKeys };

export function useCustomerTransactions(
  customerId: string,
  params?: { page?: number; pageSize?: number; start?: string; end?: string },
) {
  return useQuery({
    queryKey: transactionKeys.byCustomer(customerId, params),
    queryFn: () => transactionsApi.listByCustomer(customerId, params),
    enabled: !!customerId,
    refetchInterval: TRANSACTIONS_POLL_INTERVAL,
    refetchOnWindowFocus: true,
  });
}

export function useInfiniteCustomerTransactions(
  customerId: string,
  params?: { pageSize?: number; start?: string; end?: string },
) {
  const pageSize = params?.pageSize ?? 10;
  const normalizedParams = {
    pageSize,
    start: params?.start,
    end: params?.end,
  };
  return useInfiniteQuery({
    queryKey: transactionKeys.byCustomerInfinite(customerId, normalizedParams),
    queryFn: ({ pageParam = 1 }) =>
      transactionsApi.listByCustomer(customerId, {
        page: pageParam,
        pageSize: normalizedParams.pageSize,
        start: normalizedParams.start,
        end: normalizedParams.end,
      }),
    initialPageParam: 1,
    getNextPageParam: (lastPage, allPages) => {
      const fetched = allPages.length * normalizedParams.pageSize;
      return fetched < lastPage.total ? allPages.length + 1 : undefined;
    },
    enabled: !!customerId,
    refetchInterval: TRANSACTIONS_POLL_INTERVAL,
    refetchOnWindowFocus: true,
  });
}

export function useTransaction(id: string) {
  return useQuery({
    queryKey: transactionKeys.detail(id),
    queryFn: () => transactionsApi.get(id),
    enabled: !!id,
  });
}

export function useCreateTransaction() {
  const qc = useQueryClient();
  return useMutation({
    networkMode: "always",
    mutationFn: transactionsApi.create,
    onMutate: () => trackMutation(qc),
    onSuccess: async (created, _input, current) => {
      if (!current?.()) return;
      await reconcileTransactions(qc, [{ kind: "created", tx: created }]);
      if (current()) toast.success("Transaction created");
    },
    onError: (err: Error, _input, current) => {
      if (current?.()) toast.error(formatApiError(err));
    },
  });
}

export function useUpdateTransaction() {
  const qc = useQueryClient();
  return useMutation({
    networkMode: "always",
    mutationFn: ({
      id,
      data,
    }: {
      id: string;
      data: {
        customerId?: string;
        amount?: number;
        type?: "credit" | "debit";
        paymentMethod?: import("@/lib/api").PaymentMethod | null;
        note?: string;
      };
    }) => transactionsApi.update(id, data),
    onMutate: () => trackMutation(qc),
    onSuccess: async (updated, _input, current) => {
      if (!current?.()) return;
      await reconcileTransactions(qc, [{ kind: "updated", tx: updated }]);
      if (current()) toast.success("Transaction updated");
    },
    onError: (err: Error, _input, current) => {
      if (current?.()) toast.error(formatApiError(err));
    },
  });
}

export function useDeleteTransaction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: transactionsApi.delete,
    onMutate: () => trackMutation(qc),
    onSuccess: async (_, deletedId, current) => {
      if (!current?.()) return;
      await reconcileTransactions(qc, [{ kind: "deleted", id: deletedId }]);
      if (current()) toast.success("Transaction deleted");
    },
    onError: (err: Error, _input, current) => {
      if (current?.()) toast.error(formatApiError(err));
    },
  });
}
