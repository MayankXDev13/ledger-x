import { afterAll, beforeAll, expect, test } from "bun:test";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { readdir } from "node:fs/promises";
import type { Db } from "../db";
import * as schema from "../db/schema";
import { authHeaders, makeTestApp, requestApp } from "./helpers";

const pg = new PGlite();
const db = drizzle(pg, { schema });
const app = makeTestApp({
  withDb: async (_ctx, run) => run(db as unknown as Db),
});
const uuid = (i: number) =>
  "11111111-1111-4111-8111-" + String(i).padStart(12, "0");
const history = (id = 1) => `/transactions/customers/${uuid(id)}/transactions`;
const statement = (id = 1) => `/statements/customers/${uuid(id)}`;
const get = (path: string) => requestApp(app, path, { headers: authHeaders() });
async function read(path: string) {
  const response = await get(path);
  expect(response.status).toBe(200);
  return response.json();
}
beforeAll(async () => {
  const dir = import.meta.dir + "/../../drizzle";
  for (const file of (await readdir(dir))
    .filter((file) => file.endsWith(".sql"))
    .sort()) {
    await pg.exec(await Bun.file(dir + "/" + file).text());
  }
  for (const userId of ["user-1", "user-2"]) {
    await db
      .insert(schema.user)
      .values({ id: userId, email: userId + "@example.org", name: userId });
    await db
      .insert(schema.books)
      .values({ id: uuid(userId === "user-1" ? 10 : 11), userId });
  }
  for (let i = 1; i <= 6; i++) {
    await db
      .insert(schema.customers)
      .values({
        id: uuid(i),
        name: "customer " + i,
        phone: "1234" + i,
        userId: i === 5 ? "user-2" : "user-1",
        bookId: uuid(i === 5 ? 11 : 10),
        deletedAt: i === 4 ? new Date() : null,
      });
  }
  const now = Date.now() - 60000;
  const ago = (days: number) => new Date(now - days * 86400000);
  async function entry(
    i: number,
    customer: number,
    amount: number,
    createdAt: Date,
    deleted = false,
  ) {
    await db
      .insert(schema.transactions)
      .values({
        id: uuid(i),
        userId: customer === 5 ? "user-2" : "user-1",
        bookId: uuid(customer === 5 ? 11 : 10),
        customerId: uuid(customer),
        amount: Math.abs(amount),
        type: amount < 0 ? "debit" : "credit",
        paymentMethod: amount < 0 ? "cash" : null,
        createdAt,
        deletedAt: deleted ? new Date() : null,
      });
  }
  await entry(1, 1, 100, ago(90));
  await entry(2, 1, 250, ago(45));
  await entry(3, 1, -100, ago(1));
  await entry(4, 1, 9999, ago(1), true);
  await entry(5, 2, 400, ago(4));
  await entry(6, 3, -50, ago(1));
  await entry(7, 4, 9000, ago(0));
  await entry(8, 5, 8000, ago(0));
  // Two entries with identical timestamps, inserted in reverse ID order.
  const end = new Date("2024-02-29T23:59:59.500Z");
  await entry(10, 1, -30, end);
  await entry(9, 1, 30, end);
}, 30000);
afterAll(async () => {
  await pg.close();
});

test("chronological statement and newest-first pages agree, including timestamp ties", async () => {
  const range = "?start=2024-02-29&end=2024-02-29";
  const totals = { totalCredit: 30, totalDebit: 30 };
  expect(await read(statement() + range)).toMatchObject({
    ...totals,
    openingBalance: 0,
    closingBalance: 0,
    entries: [
      { id: uuid(9), runningBalance: 30 },
      { id: uuid(10), runningBalance: 0, paymentMethod: "cash" },
    ],
  });
  for (const page of [1, 2, 3]) {
    expect(
      await read(history() + range + "&pageSize=1&page=" + page),
    ).toMatchObject({
      ...totals,
      totalAmount: 60,
      total: 2,
      page,
      pageSize: 1,
      data:
        page === 3
          ? []
          : [{ id: uuid(11 - page), runningBalance: page === 1 ? 0 : 30 }],
    });
  }
});
test("opening balances carry across pages and deleted rows never affect sums", async () => {
  const start = new Date(Date.now() - 50 * 86400000).toISOString().slice(0, 10);
  const range = "?start=" + start;
  expect(await read(statement() + range)).toMatchObject({
    openingBalance: 100,
    closingBalance: 250,
    totalCredit: 250,
    totalDebit: 100,
    entries: [{ runningBalance: 350 }, { runningBalance: 250 }],
  });
  expect(await read(history() + range + "&page=2&pageSize=1")).toMatchObject({
    total: 2,
    totalCredit: 250,
    totalDebit: 100,
    data: [{ runningBalance: 350 }],
  });
  expect(await read(statement())).toMatchObject({
    openingBalance: 0,
    closingBalance: 250,
    totalCredit: 380,
    totalDebit: 130,
  });
  expect(await read(history(6))).toMatchObject({
    data: [],
    total: 0,
    totalCredit: 0,
    totalDebit: 0,
    totalAmount: 0,
  });
  for (const id of [4, 5]) {
    expect((await get(statement(id))).status).toBe(404);
    expect(await read(history(id))).toMatchObject({ total: 0, data: [] });
  }
});
test("all views agree on active owned entries, FIFO age and positive totals", async () => {
  expect(await read("/customers/balances")).toEqual({
    [uuid(1)]: { outstanding: 250, ageDays: 45 },
    [uuid(2)]: { outstanding: 400, ageDays: 4 },
    [uuid(3)]: { outstanding: -50, ageDays: null },
    [uuid(6)]: { outstanding: 0, ageDays: null },
  });
  const older = { customerId: uuid(1), outstanding: 250, ageDays: 45 };
  const newer = { customerId: uuid(2), outstanding: 400, ageDays: 4 };
  expect(await read("/collection")).toMatchObject({
    totalReceivables: 650,
    data: [newer, older],
  });
  expect(await read("/collection?sort=age")).toMatchObject({
    totalReceivables: 650,
    data: [older, newer],
  });
  const analytics = (await read("/dashboard/analytics")) as {
    trend: { credit: number; debit: number }[];
  };
  expect(analytics).toMatchObject({
    totalReceivables: 650,
    topDebtors: [newer, older],
    aging: { "0-30": 400, "31-60": 250, "60+": 0 },
  });
  expect(analytics.trend).toHaveLength(12);
  expect(analytics.trend.reduce((sum, p) => sum + p.credit - p.debit, 0)).toBe(
    600,
  );
  expect(analytics.trend.some((p) => !p.credit && !p.debit)).toBe(true);
});
