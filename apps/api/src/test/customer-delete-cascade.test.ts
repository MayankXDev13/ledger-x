import { describe, expect, it } from "bun:test";
import {
  FakeDb,
  authHeaders,
  fakeWithDb,
  makeTestApp,
  requestApp,
} from "./helpers";

const customerId = "11111111-1111-4111-8111-111111111111";

function appWith(db: FakeDb) {
  return makeTestApp({ withDb: fakeWithDb(db) });
}

describe("customer soft-delete cascade (C1)", () => {
  it("soft-deletes both customer and their transactions inside a DB transaction", async () => {
    const db = new FakeDb();
    db.queueUpdate({ id: customerId }); // customers soft-delete
    db.queueUpdate(); // transactions soft-delete

    const response = await requestApp(appWith(db), `/customers/${customerId}`, {
      method: "DELETE",
      headers: authHeaders(),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ success: true });
    expect(db.transactionCalls).toBe(1);
    expect(db.updateCalls).toBe(2);
  });

  it("does not update transactions when the customer is not found", async () => {
    const db = new FakeDb();
    db.queueUpdate(); // 0 customers matched

    const response = await requestApp(appWith(db), `/customers/${customerId}`, {
      method: "DELETE",
      headers: authHeaders(),
    });

    expect(response.status).toBe(404);
    expect(db.transactionCalls).toBe(1);
    expect(db.updateCalls).toBe(1);
  });

  it("omits deleted-customer transactions from dashboard analytics", async () => {
    const db = new FakeDb();
    db.queueSelect({ id: "c-active", name: "Active Shop" });
    db.queueSelect(
      { customerId: "c-active", amount: 500, type: "credit", createdAt: new Date() },
      { customerId: "c-deleted", amount: 9000, type: "credit", createdAt: new Date() },
    );

    const response = await requestApp(appWith(db), "/dashboard/analytics", {
      headers: authHeaders(),
    });
    const body = (await response.json()) as {
      topDebtors: { customerId: string; name: string; outstanding: number }[];
      totalReceivables: number;
      trend: { credit: number }[];
    };

    expect(response.status).toBe(200);
    expect(body.topDebtors).toHaveLength(1);
    expect(body.topDebtors[0].customerId).toBe("c-active");
    expect(body.totalReceivables).toBe(500);
    expect(body.trend.at(-1)?.credit).toBe(500);
  });

  it("omits deleted-customer transactions from transactions.csv", async () => {
    const db = new FakeDb();
    db.queueSelect(
      {
        id: "t-active",
        customerId: "c-active",
        type: "credit",
        amount: 250,
        paymentMethod: null,
        note: null,
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
        updatedAt: new Date("2026-01-01T00:00:00.000Z"),
      },
      {
        id: "t-orphaned",
        customerId: "c-deleted",
        type: "credit",
        amount: 9999,
        paymentMethod: null,
        note: null,
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
        updatedAt: new Date("2026-01-01T00:00:00.000Z"),
      },
    );
    db.queueSelect({ id: "c-active", name: "Active Shop" });

    const response = await requestApp(
      appWith(db),
      "/exports/transactions.csv",
      { headers: authHeaders() },
    );
    const body = await response.text();

    expect(response.status).toBe(200);
    expect(body).toContain("t-active");
    expect(body).not.toContain("t-orphaned");
    expect(body).not.toContain("9999.00");
  });
});
