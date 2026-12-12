import { describe, expect, it } from "bun:test";
import {
  createReplayGuard,
  pendingCustomersFrom,
  queuedEntriesFrom,
  type QueueItem,
} from "./queue-core";

function item(overrides: Partial<QueueItem> = {}): QueueItem {
  return {
    id: "00000000-0000-4000-8000-000000000001",
    kind: "transaction.create",
    status: "pending",
    seq: 1,
    payload: {
      customerId: "customer-1",
      amount: 500,
      type: "credit",
      paymentMethod: null,
      note: "Groceries",
    },
    createdAt: "2026-01-01T00:00:00.000Z",
    syncedAt: null,
    attempts: 0,
    lastError: null,
    ...overrides,
  };
}

describe("createReplayGuard", () => {
  it("never runs concurrently and coalesces concurrent callers into one follow-up pass", async () => {
    const guard = createReplayGuard();
    let runs = 0;
    let activeCount = 0;
    let maxActive = 0;
    let releaseFirst: () => void = () => {};
    const firstGate = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });

    const task = async () => {
      runs += 1;
      activeCount += 1;
      maxActive = Math.max(maxActive, activeCount);
      if (runs === 1) {
        await firstGate;
      }
      activeCount -= 1;
      return runs;
    };

    // Three callers ask for a sync while the first pass is in flight:
    // pass 1 finishes, then the two waiting callers coalesce into one pass 2.
    const first = guard.run(task);
    const second = guard.run(task);
    const third = guard.run(task);
    releaseFirst();
    const results = await Promise.all([first, second, third]);

    expect(maxActive).toBe(1);
    expect(runs).toBe(2);
    expect(results).toEqual([1, 2, 2]);
    expect(guard.isRunning()).toBe(false);
  });

  it("allows the next replay once the first one finished", async () => {
    const guard = createReplayGuard();
    expect(await guard.run(async () => "first")).toBe("first");
    expect(guard.isRunning()).toBe(false);
    expect(await guard.run(async () => "second")).toBe("second");
  });

  it("releases the guard when the task throws", async () => {
    const guard = createReplayGuard();
    await expect(
      guard.run(async () => {
        throw new Error("network down");
      }),
    ).rejects.toThrow("network down");
    expect(guard.isRunning()).toBe(false);
  });
});

describe("queuedEntriesFrom", () => {
  it("returns only pending entries the server has not accepted yet", () => {
    const entries = queuedEntriesFrom([
      item({ id: "pending" }),
      item({ id: "failed", status: "failed" }),
    ]);

    expect(entries.map((entry) => entry.id)).toEqual(["pending"]);
    expect(entries[0].amount).toBe(500);
    expect(entries[0].type).toBe("credit");
    expect(entries[0].pending).toBe(true);
  });

  it("excludes synced entries so older or deleted server rows are never resurrected", () => {
    const entries = queuedEntriesFrom([
      item({
        id: "synced",
        status: "synced",
        syncedAt: "x",
        payload: {
          id: "synced",
          customerId: "customer-1",
          amount: 500,
          type: "credit",
        },
      }),
    ]);

    expect(entries).toHaveLength(0);
  });
});

describe("pendingCustomersFrom", () => {
  it("returns customers that are still waiting to sync", () => {
    const customers = pendingCustomersFrom([
      item({
        id: "customer-1",
        kind: "customer.create",
        payload: { name: "Ramesh", phone: "+91 99999 00001" },
      }),
    ]);

    expect(customers).toEqual([
      { id: "customer-1", name: "Ramesh", phone: "+91 99999 00001" },
    ]);
  });

  it("excludes synced and failed customers from the pending list", () => {
    const customers = pendingCustomersFrom([
      item({ id: "rejected", kind: "customer.create", status: "failed" }),
      item({
        id: "customer-1",
        kind: "customer.create",
        status: "synced",
        syncedAt: "x",
        payload: { name: "Ramesh", phone: "+91 99999 00001" },
      }),
    ]);

    expect(customers).toHaveLength(0);
  });
});
