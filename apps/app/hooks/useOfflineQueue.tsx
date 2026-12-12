import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import { reconcileTransactions } from "@ledger-x/ledger-cache";
import { offlineQueue } from "@/lib/offline-queue";
import { useSession } from "@/lib/session-provider";
import type { Customer, PaymentMethod, Transaction } from "@/lib/api";
import { useConnectivity } from "@/hooks/useConnectivity";
import {
  pendingCustomersFrom,
  queuedEntriesFrom,
  type PendingCustomer,
  type QueuedEntry,
  type QueueItem,
} from "@/lib/queue-core";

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
  /** Pending transactions for the current user only. */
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

export function OfflineQueueProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const { user } = useSession();
  const userId = user?.id;
  const { isOnline, appState } = useConnectivity();
  const [items, setItems] = useState<QueueItem[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const current = useRef<ReturnType<typeof offlineQueue> | null>(null);

  const queue = useMemo(() => {
    if (!userId) return null;
    const instance: ReturnType<typeof offlineQueue> = offlineQueue(userId, {
      active: () => current.current === instance,
      busy: setSyncing,
      changed: setItems,
      accepted: async (entries) => {
        setLastSyncedAt(new Date().toISOString());
        await reconcileTransactions(
          queryClient,
          entries
            .filter((entry): entry is Transaction => "customerId" in entry)
            .map((tx) => ({ kind: "created", tx })),
          entries.filter(
            (entry): entry is Customer => !("customerId" in entry),
          ),
        );
      },
    });
    return instance;
  }, [queryClient, userId]);

  const reload = useCallback(async () => {
    await queue?.reload();
  }, [queue]);

  useLayoutEffect(() => {
    current.current = queue;
    setItems([]);
    setSyncing(false);
    setLastSyncedAt(null);
    void reload();
    return () => {
      current.current = null;
    };
  }, [queue, reload]);

  const sync = useCallback(async () => (queue ? queue.sync() : 0), [queue]);
  useEffect(() => {
    if (isOnline && appState === "active") void sync();
  }, [isOnline, appState, sync]);

  const queueCustomer = useCallback(
    async (data: { name: string; phone: string }) => {
      if (!queue) throw new Error("Sign in required to save a customer");
      return queue.submit("customer.create", data, isOnline);
    },
    [queue, isOnline],
  );
  const queueTransaction = useCallback(
    async (data: OfflineWriteInput) => {
      if (!queue) throw new Error("Sign in required to save a transaction");
      return queue.submit(
        "transaction.create",
        { ...data, paymentMethod: data.paymentMethod ?? null },
        isOnline,
      );
    },
    [queue, isOnline],
  );
  const retry = useCallback(
    async (id: string) => {
      await queue?.retry(id);
    },
    [queue],
  );
  const discard = useCallback(
    async (id: string) => {
      await queue?.discard(id);
    },
    [queue],
  );
  const outstanding = items.length;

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
    throw new Error(
      "useOfflineQueue must be used inside an OfflineQueueProvider",
    );
  }
  return value;
}

export type QueuedCustomer = Customer;
export type QueuedTransaction = Transaction;
