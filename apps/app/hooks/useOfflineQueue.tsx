// Offline write queue controller: enqueue customer/transaction writes with
// device UUIDs, replay on connectivity change + app foreground, expose counts
// for the pending indicator and the failed-item review UI.
//
// The queue is owned by one provider for the whole app. Before this, every
// screen that used the queue ran its own `initQueue()` and its own
// `processQueue()` on reconnect, so the same FIFO rows could be replayed
// more than once.
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useQueryClient, type InfiniteData } from "@tanstack/react-query";
import {
  collectionKeys,
  customerKeys,
  dashboardKeys,
  statementKeys,
  transactionKeys,
} from "@/hooks/query-keys";
import {
  claimLegacyItems,
  discardItem,
  enqueue,
  initQueue,
  listAll,
  outstandingCount,
  processQueue,
  pruneSynced,
  retryItem,
} from "@/lib/offline-queue";
import { useSession } from "@/lib/session-provider";
import {
  customersApi,
  transactionsApi,
  type Analytics,
  type Customer,
  type DashboardMetrics,
  type PagedTransactions,
  type PaymentMethod,
  type Transaction,
} from "@/lib/api";
import {
  applyBalanceDelta,
  applyCreatedTransactionToInfinite,
  applyTransactionToDashboardAnalytics,
  applyTransactionToDashboardMetrics,
  type CustomerBalancesMap,
} from "@/lib/transaction-cache";
import { useConnectivity } from "@/hooks/useConnectivity";
import {
  createReplayGuard,
  pendingCustomersFrom,
  queuedEntriesFrom,
  submissionRejection,
  type PendingCustomer,
  type QueuedEntry,
  type QueueItem,
} from "@/lib/queue-core";

async function execute(
  kind: QueueItem["kind"],
  payload: Record<string, unknown>,
): Promise<unknown> {
  if (kind === "customer.create") {
    return customersApi.create(payload as { id: string; name: string; phone: string });
  }
  return transactionsApi.create(
    payload as {
      id: string;
      customerId: string;
      amount: number;
      type: "credit" | "debit";
      paymentMethod?: PaymentMethod | null;
      note?: string;
    },
  );
}

export interface OfflineWriteInput {
  customerId: string;
  amount: number;
  type: "credit" | "debit";
  paymentMethod?: PaymentMethod | null;
  note?: string;
}

export type { PendingCustomer, QueuedEntry };

export interface OfflineQueueValue {
  items: QueueItem[];
  /**
   * Every transaction the queue knows about. An entry the server has not
   * accepted yet is marked `pending`; one the server just accepted stays in
   * the list until the server list holds it under the same id.
   */
  queuedEntries: QueuedEntry[];
  /** Customers created offline that the server has not accepted yet. */
  pendingCustomers: PendingCustomer[];
  outstanding: number;
  syncing: boolean;
  isOnline: boolean;
  lastSyncedAt: string | null;
  queueCustomer: (data: { name: string; phone: string }) => Promise<string>;
  queueTransaction: (data: OfflineWriteInput) => Promise<string>;
  retry: (id: string) => Promise<void>;
  discard: (id: string) => Promise<void>;
  sync: () => Promise<number>;
  reload: () => Promise<void>;
}

const OfflineQueueContext = createContext<OfflineQueueValue | null>(null);

/**
 * Raises the rejection of a queued write the server permanently refused.
 *
 * The queue keeps the write as a failed item so the user can review, retry or
 * discard it later, but the screen that submitted it has to hear about the
 * rejection as well — otherwise the user is told the entry was recorded when
 * the server never accepted it.
 */
async function assertAccepted(itemId: string, userId: string): Promise<void> {
  const rejection = submissionRejection(await listAll(userId), itemId);
  if (rejection) throw new Error(rejection);
}

export function OfflineQueueProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const { user } = useSession();
  const userId = user?.id ?? null;
  const { isOnline, appState } = useConnectivity();
  const [items, setItems] = useState<QueueItem[]>([]);
  const [outstanding, setOutstanding] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const replayGuard = useRef(createReplayGuard()).current;

  const reload = useCallback(async () => {
    if (!userId) {
      setItems([]);
      setOutstanding(0);
      return;
    }
    const [all, count] = await Promise.all([
      listAll(userId),
      outstandingCount(userId),
    ]);
    setItems(all);
    setOutstanding(count);
  }, [userId]);

  const sync = useCallback(async () => {
    if (!userId) return 0;
    // One in-flight replay for the whole app: a second call is ignored
    // rather than racing the first one over the same FIFO rows.
    const accepted = await replayGuard.run(async () => {
      setSyncing(true);
      try {
        await claimLegacyItems(userId);
        const count = await processQueue(execute, userId);
        if (count > 0) {
          setLastSyncedAt(new Date().toISOString());
          await Promise.all([
            queryClient.invalidateQueries({ queryKey: dashboardKeys.all }),
            queryClient.invalidateQueries({ queryKey: customerKeys.all }),
            queryClient.invalidateQueries({ queryKey: transactionKeys.all }),
            queryClient.invalidateQueries({ queryKey: collectionKeys.all }),
            queryClient.invalidateQueries({ queryKey: statementKeys.all }),
          ]);
          // Prune synced rows after active queries have refetched so synced
          // entries never accumulate, double-count totals, or resurrect deleted rows.
          await pruneSynced(userId);
        }
        await reload();
        return count;
      } finally {
        setSyncing(false);
      }
    });
    return accepted ?? 0;
  }, [userId, reload, queryClient]);

  // Replay on connectivity change, sign-in, and app foreground.
  useEffect(() => {
    if (userId && isOnline && appState === "active") {
      sync();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, isOnline, appState]);

  useEffect(() => {
    if (!userId) {
      setItems([]);
      setOutstanding(0);
      return;
    }
    initQueue()
      .then(() => claimLegacyItems(userId))
      .then(() => pruneSynced(userId))
      .then(reload);
  }, [userId, reload]);

  /** Queue a customer creation; returns the device UUID used as the id. */
  /**
   * Queue a customer creation; returns the device UUID used as the id.
   *
   * When the device is online the queue is replayed straight away, so the
   * server has the record before the caller refetches. Without this a write
   * sat in the local queue until the app was backgrounded and refocused, and
   * every screen that reads from the server showed stale data for tens of
   * seconds.
   *
   * When that immediate replay is permanently rejected, the rejection is
   * raised to the caller: the screen that submitted the write must not tell
   * the user it was recorded when the server refused it.
   */
  const queueCustomer = useCallback(
    async (data: { name: string; phone: string }): Promise<string> => {
      if (!userId) throw new Error("Sign in required to save a customer");
      const item = await enqueue("customer.create", data, undefined, userId);
      await reload();
      if (isOnline) {
        await sync();
        await assertAccepted(item.id, userId);
      }
      return item.id;
    },
    [userId, reload, sync, isOnline],
  );

  /**
   * Queue a ledger entry against a (possibly device-created) customer id.
   *
   * Replays immediately when online, for the same reason as `queueCustomer`,
   * and reports a permanent rejection to the caller the same way.
   */
  const queueTransaction = useCallback(
    async (data: OfflineWriteInput): Promise<string> => {
      if (!userId) throw new Error("Sign in required to save a transaction");
      const item = await enqueue(
        "transaction.create",
        {
          amount: data.amount,
          customerId: data.customerId,
          type: data.type,
          paymentMethod: data.paymentMethod ?? null,
          note: data.note,
        },
        undefined,
        userId,
      );
      await reload();

      if (isOnline) {
        const prevBalances = queryClient.getQueryData<CustomerBalancesMap>(
          customerKeys.balances(),
        );
        const prevOutstanding = prevBalances?.[data.customerId]?.outstanding;
        const creditDelta = data.type === "credit" ? data.amount : 0;
        const debitDelta = data.type === "debit" ? data.amount : 0;
        const delta = creditDelta - debitDelta;
        const syncStartedAt = Date.now();

        const syncedCount = await sync();
        await assertAccepted(item.id, userId);

        // Only patch inactive caches when the server actually accepted this write
        // (i.e. syncedCount > 0 and item is no longer pending in the queue).
        // When offline or on transient failure, screen overlays fold pending
        // queuedEntries so patching here would double-count; on permanent 4xx
        // rejection assertAccepted throws above so no ghost entry is written.
        const remaining = await listAll(userId);
        const stillPending = remaining.some(
          (entry) => entry.id === item.id && entry.status === "pending",
        );

        if (syncedCount > 0 && !stillPending) {
          const syncedTx: Transaction = {
            id: item.id,
            userId,
            customerId: data.customerId,
            amount: data.amount,
            type: data.type,
            paymentMethod: data.paymentMethod ?? null,
            note: data.note ?? null,
            createdAt: item.createdAt,
          };

          const wasNotRefetched = (key: readonly unknown[]) =>
            (queryClient.getQueryState(key)?.dataUpdatedAt ?? 0) < syncStartedAt;

          if (wasNotRefetched(transactionKeys.byCustomerInfinite(data.customerId))) {
            queryClient.setQueriesData<InfiniteData<PagedTransactions>>(
              { queryKey: transactionKeys.byCustomerInfinite(data.customerId) },
              (old) => applyCreatedTransactionToInfinite(old, syncedTx),
            );
          }
          if (wasNotRefetched(dashboardKeys.recentTransactions())) {
            queryClient.setQueryData<Transaction[]>(
              dashboardKeys.recentTransactions(),
              (old) => {
                if (!old) return old;
                if (old.some((tx) => tx.id === syncedTx.id)) return old;
                return [syncedTx, ...old].slice(0, 5);
              },
            );
          }
          if (wasNotRefetched(customerKeys.balances())) {
            queryClient.setQueryData<CustomerBalancesMap>(
              customerKeys.balances(),
              (old) => applyBalanceDelta(old, data.customerId, delta),
            );
          }
          if (wasNotRefetched(dashboardKeys.metrics())) {
            queryClient.setQueryData<DashboardMetrics>(
              dashboardKeys.metrics(),
              (old) => applyTransactionToDashboardMetrics(old, delta, item.createdAt),
            );
          }
          if (wasNotRefetched(dashboardKeys.analytics())) {
            queryClient.setQueryData<Analytics>(dashboardKeys.analytics(), (old) =>
              applyTransactionToDashboardAnalytics(old, {
                customerId: data.customerId,
                creditDelta,
                debitDelta,
                createdAt: item.createdAt,
                previousCustomerOutstanding: prevOutstanding,
              }),
            );
          }
        }
      }
      return item.id;
    },
    [userId, reload, sync, isOnline, queryClient],
  );

  const retry = useCallback(
    async (id: string) => {
      if (!userId) return;
      await retryItem(id, userId);
      await reload();
      await sync();
    },
    [userId, reload, sync],
  );

  const discard = useCallback(
    async (id: string) => {
      if (!userId) return;
      await discardItem(id, userId);
      await reload();
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: transactionKeys.all }),
        queryClient.invalidateQueries({ queryKey: customerKeys.all }),
        queryClient.invalidateQueries({ queryKey: dashboardKeys.all }),
      ]);
    },
    [userId, reload, queryClient],
  );

  /** Queued writes the server has not accepted yet. */
  const queuedEntries = useMemo(() => queuedEntriesFrom(items), [items]);
  const pendingCustomers = useMemo(() => pendingCustomersFrom(items), [items]);

  const value = useMemo<OfflineQueueValue>(
    () => ({
      items,
      queuedEntries,
      pendingCustomers,
      outstanding,
      syncing,
      isOnline,
      lastSyncedAt,
      queueCustomer,
      queueTransaction,
      retry,
      discard,
      sync,
      reload,
    }),
    [
      items,
      queuedEntries,
      pendingCustomers,
      outstanding,
      syncing,
      isOnline,
      lastSyncedAt,
      queueCustomer,
      queueTransaction,
      retry,
      discard,
      sync,
      reload,
    ],
  );

  return (
    <OfflineQueueContext.Provider value={value}>
      {children}
    </OfflineQueueContext.Provider>
  );
}

/** The shared offline queue. Throws if used outside the provider. */
export function useOfflineQueue(): OfflineQueueValue {
  const value = useContext(OfflineQueueContext);
  if (!value) {
    throw new Error("useOfflineQueue must be used inside an OfflineQueueProvider");
  }
  return value;
}

export type QueuedCustomer = Customer;
export type QueuedTransaction = Transaction;
