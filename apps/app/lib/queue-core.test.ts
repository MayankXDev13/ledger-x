import { describe, expect, it } from "bun:test";
import {
  classifyFailure,
  entriesNotIn,
  queuedEntriesFrom,
  type QueueItem,
} from "./queue-core";

function item(overrides: Partial<QueueItem> = {}): QueueItem {
  return {
    id: "00000000-0000-4000-8000-000000000001",
    kind: "customer.create",
    status: "pending",
    seq: 1,
    payload: { name: "Ramesh", phone: "+91 99999 00001" },
    createdAt: "2026-01-01T00:00:00.000Z",
    syncedAt: null,
    attempts: 0,
    lastError: null,
    ...overrides,
  };
}

describe("classifyFailure", () => {
  it("marks validation rejections permanent", () => {
    expect(classifyFailure(400)).toBe("permanent");
    expect(classifyFailure(404)).toBe("permanent");
    expect(classifyFailure(422)).toBe("permanent");
  });

  it("marks network and server failures transient", () => {
    expect(classifyFailure(null)).toBe("transient");
    expect(classifyFailure(500)).toBe("transient");
    expect(classifyFailure(503)).toBe("transient");
  });

  it("treats auth expiry, timeouts and rate limits as transient", () => {
    expect(classifyFailure(401)).toBe("transient");
    expect(classifyFailure(408)).toBe("transient");
    expect(classifyFailure(429)).toBe("transient");
  });
});

describe("entriesNotIn", () => {
  const queued = queuedEntriesFrom([
    item({ id: "pending", kind: "transaction.create" }),
    item({ id: "pending-2", kind: "transaction.create" }),
    item({
      id: "synced",
      kind: "transaction.create",
      status: "synced",
      syncedAt: "x",
      payload: {
        id: "synced",
        customerId: "customer-1",
        amount: 500,
        type: "credit",
      },
    }),
    item({
      id: "failed",
      kind: "transaction.create",
      status: "failed",
      lastError: "Rejected",
      payload: {
        id: "failed",
        customerId: "customer-1",
        amount: 500,
        type: "credit",
      },
    }),
  ]);

  it("keeps pending writes the server does not hold yet", () => {
    const missing = entriesNotIn(queued, []);
    expect(missing.map((entry) => entry.id)).toEqual(["pending", "pending-2"]);
  });

  it("excludes synced and failed writes so they never double-count or resurrect", () => {
    expect(queued.map((entry) => entry.id)).toEqual(["pending", "pending-2"]);
  });

  it("drops a pending write once the server list already holds its id", () => {
    const missing = entriesNotIn(queued, ["pending-2"]);
    expect(missing.map((entry) => entry.id)).toEqual(["pending"]);
  });
});
