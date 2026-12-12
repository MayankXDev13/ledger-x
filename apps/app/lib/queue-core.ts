// Shared retry classification, replay scheduling and pending UI projections.

export type QueueKind = "customer.create" | "transaction.create";

export type QueueStatus = "pending" | "synced" | "failed";

export interface QueueItem {
  /** Device-generated UUID; also the server primary key (idempotency key). */
  id: string;
  kind: QueueKind;
  status: QueueStatus;
  /** Monotonic sequence preserving enqueue order; FIFO processing key. */
  seq: number;
  payload: Record<string, unknown>;
  createdAt: string;
  syncedAt: string | null;
  attempts: number;
  lastError: string | null;
}

export type FailureKind = "permanent" | "transient";

/**
 * Classify a failure. 4xx (except 401/408/429) means the server rejected the
 * payload — retrying unchanged will never succeed, so the item becomes a
 * visible failed entry. Auth expiry (401), network errors and 5xx stay pending.
 */
export function classifyFailure(status: number | null): FailureKind {
  if (status === null) return "transient";
  if (status === 401 || status === 408 || status === 429) return "transient";
  if (status >= 500) return "transient";
  if (status >= 400) return "permanent";
  return "transient";
}

/**
 * Guards the queue against two concurrent replays while coalescing follow-up
 * requests.
 *
 * The queue is owned by one provider for the whole app, so several screens or
 * a foreground sync plus a new transaction submission can ask for a sync at the
 * same moment. Only one replay runs at a time, and any callers arriving while a
 * replay is in flight are coalesced into a single follow-up pass once the
 * active pass finishes so newly enqueued writes are never dropped.
 */
export function createReplayGuard() {
  let running = false;
  let queuedWaiters: {
    task: () => Promise<unknown>;
    resolve: (value: unknown) => void;
    reject: (reason: unknown) => void;
  }[] = [];

  async function flushQueued() {
    try {
      while (queuedWaiters.length > 0) {
        const batch = queuedWaiters;
        queuedWaiters = [];
        const nextTask = batch[batch.length - 1].task;
        try {
          const result = await nextTask();
          for (const waiter of batch) waiter.resolve(result);
        } catch (err) {
          for (const waiter of batch) waiter.reject(err);
        }
      }
    } finally {
      // Cleared synchronously right after the loop sees queuedWaiters empty,
      // eliminating the microtask gap where a late waiter could hang forever.
      running = false;
    }
  }

  return {
    isRunning: () => running,
    /** Runs `task` exclusively, coalescing concurrent callers into one follow-up pass. */
    async run<T>(task: () => Promise<T>): Promise<T | null> {
      if (running) {
        return new Promise<T>((resolve, reject) => {
          queuedWaiters.push({
            task: task as () => Promise<unknown>,
            resolve: resolve as (value: unknown) => void,
            reject,
          });
        });
      }
      running = true;
      try {
        return await task();
      } finally {
        if (queuedWaiters.length > 0) {
          void flushQueued();
        } else {
          running = false;
        }
      }
    },
  };
}

/** A transaction the queue knows about. */
export interface QueuedEntry {
  id: string;
  customerId: string;
  amount: number;
  type: "credit" | "debit";
  paymentMethod: string | null;
  note: string | null;
  createdAt: string;
  /** True while the server has not accepted the write. */
  pending: boolean;
}

/**
 * Pending transactions that have not been accepted by the server yet.
 *
 * Synced rows are excluded so older synced entries that scroll past page 1
 * (or get deleted on the server) are never double-counted or resurrected.
 * Permanently failed rows are also excluded from ledger projections; they
 * remain visible in the offline-queue review bar for retry or discard.
 */
export function queuedEntriesFrom(items: QueueItem[]): QueuedEntry[] {
  return items
    .filter(
      (item) => item.kind === "transaction.create" && item.status === "pending",
    )
    .map((item) => ({
      id: item.id,
      customerId: String(item.payload.customerId ?? ""),
      amount: Number(item.payload.amount ?? 0),
      type: item.payload.type === "debit" ? "debit" : "credit",
      paymentMethod: (item.payload.paymentMethod as string | null) ?? null,
      note: (item.payload.note as string | null) ?? null,
      createdAt: item.createdAt,
      pending: true,
    }));
}

/** A queued customer the server has not accepted yet. */
export interface PendingCustomer {
  id: string;
  name: string;
  phone: string;
}

export function entriesNotIn(
  queued: QueuedEntry[],
  serverIds: readonly string[],
): QueuedEntry[] {
  const known = new Set(serverIds);
  return queued.filter((entry) => !known.has(entry.id));
}

/** Projects the queue into the customers that are still waiting to sync. */
export function pendingCustomersFrom(items: QueueItem[]): PendingCustomer[] {
  return items
    .filter(
      (item) => item.kind === "customer.create" && item.status === "pending",
    )
    .map((item) => ({
      id: item.id,
      name: String(item.payload.name ?? ""),
      phone: String(item.payload.phone ?? ""),
    }));
}
