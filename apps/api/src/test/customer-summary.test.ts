import { describe, expect, it } from "bun:test";
import { FakeDb, authHeaders, fakeWithDb, makeTestApp, requestApp } from "./helpers";

const path =
  "/transactions/customers/11111111-1111-4111-8111-111111111111/transactions";

function appWith(db: FakeDb) {
  return makeTestApp({ withDb: fakeWithDb(db) });
}

function request(app: ReturnType<typeof appWith>, query: string) {
  return requestApp(app, `${path}${query}`, { headers: authHeaders() });
}

describe("customer transaction summary", () => {
  it("coerces numeric-string sums to numbers", async () => {
    const db = new FakeDb();
    db.queueSelect({
      id: "tx-1",
      amount: 100,
      type: "credit",
      runningBalance: "100",
    });
    db.queueSelect({ total: "1", totalCredit: "760", totalDebit: "1526" });

    const response = await request(appWith(db), "");
    const body = (await response.json()) as Record<string, unknown>;

    expect(response.status).toBe(200);
    expect(body).toMatchObject({
      totalCredit: 760,
      totalDebit: 1526,
      totalAmount: 2286,
    });
    expect((body.data as { runningBalance: unknown }[])[0].runningBalance).toBe(
      100,
    );
  });
});
