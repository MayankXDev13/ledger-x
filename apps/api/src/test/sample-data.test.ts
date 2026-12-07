import { describe, expect, it } from "bun:test";
import {
  FakeDb,
  authHeaders,
  fakeWithDb,
  makeTestApp,
  queueFlags,
  requestApp,
} from "./helpers";

function appWith(db: FakeDb) {
  return makeTestApp({ withDb: fakeWithDb(db) });
}

describe("sample data", () => {
  it("seeds labeled sample customers and entries", async () => {
    const db = new FakeDb();
    queueFlags(db);
    db.queueSelect(); // book lookup
    db.queueInsert({ id: "book-1", userId: "user-1", isDefault: true });
    db.queueInsert(
      { id: "c1", isSample: true },
      { id: "c2", isSample: true },
      { id: "c3", isSample: true },
    );
    db.queueInsert({ id: "t1" }, { id: "t2" }, { id: "t3" }, { id: "t4" }, { id: "t5" }, { id: "t6" });

    const response = await requestApp(appWith(db), "/sample-data", {
      method: "POST",
      headers: authHeaders(),
    });
    const body = (await response.json()) as {
      customers: { isSample: boolean }[];
      transactions: unknown[];
    };

    expect(response.status).toBe(201);
    expect(body.customers).toHaveLength(3);
    expect(body.customers.every((customer) => customer.isSample)).toBe(true);
    expect(body.transactions).toHaveLength(6);
  });

  it("returns existing sample data idempotently without creating duplicates (M7)", async () => {
    const db = new FakeDb();
    queueFlags(db);
    db.queueSelect({ id: "c1", isSample: true }); // existing sample customers
    db.queueSelect({ id: "t1", isSample: true }); // existing sample transactions

    const response = await requestApp(appWith(db), "/sample-data", {
      method: "POST",
      headers: authHeaders(),
    });

    expect(response.status).toBe(200);
    expect(db.insertCalls).toBe(0);
  });

  it("removes only sample records and preserves customers with real transactions", async () => {
    const db = new FakeDb();
    db.queueDelete(); // delete sample transactions
    db.queueUpdate(); // promote sample customers with real transactions
    db.queueDelete(); // delete remaining sample-only customers

    const response = await requestApp(appWith(db), "/sample-data", {
      method: "DELETE",
      headers: authHeaders(),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ success: true });
    expect(db.transactionCalls).toBe(1);
    expect(db.deleteCalls).toBe(2);
    expect(db.updateCalls).toBe(1);
  });

  it("rejects seeding when sample_data flag is disabled, but still allows cleanup", async () => {
    const dbPost = new FakeDb();
    queueFlags(dbPost, { sample_data: false });

    const postResponse = await requestApp(appWith(dbPost), "/sample-data", {
      method: "POST",
      headers: authHeaders(),
    });
    expect(postResponse.status).toBe(403);

    const dbDelete = new FakeDb();
    dbDelete.queueDelete();
    dbDelete.queueUpdate();
    dbDelete.queueDelete();

    const deleteResponse = await requestApp(appWith(dbDelete), "/sample-data", {
      method: "DELETE",
      headers: authHeaders(),
    });
    expect(deleteResponse.status).toBe(200);
  });

  it("requires authentication", async () => {
    const response = await requestApp(makeTestApp(), "/sample-data", {
      method: "POST",
    });
    expect(response.status).toBe(401);
  });
});
