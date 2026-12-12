import { expect, test } from "bun:test";
import { QueryClient } from "@tanstack/react-query";
import { reconcileTransactions } from "./index";
import {
  customerKeys,
  dashboardKeys,
  transactionKeys,
  collectionKeys,
  statementKeys,
} from "./keys";

const customerId = "c1";
const sale = {
  id: "1",
  customerId,
  createdAt: "2025-01-01T12:00:00Z",
  type: "credit" as const,
  amount: 100,
};
const payment = {
  ...sale,
  id: "2",
  createdAt: "2025-01-02T12:00:00Z",
  type: "debit" as const,
  amount: 40,
};
const history = transactionKeys.byCustomerInfinite(customerId, { pageSize: 1 });
const range = transactionKeys.byCustomer(customerId, {
  start: "2025-01-02",
  end: "2025-01-02",
});
function seed() {
  const client = new QueryClient();
  const totals = {
    pageSize: 1,
    total: 2,
    totalAmount: 140,
    totalCredit: 100,
    totalDebit: 40,
  };
  client.setQueryData(history, {
    pages: [
      { ...totals, page: 1, data: [{ ...payment, runningBalance: 60 }] },
      { ...totals, page: 2, data: [{ ...sale, runningBalance: 100 }] },
    ],
    pageParams: [1, 2],
  });
  client.setQueryData(range, {
    ...totals,
    total: 1,
    totalCredit: 0,
    totalAmount: 40,
    page: 1,
    start: "2025-01-02",
    end: "2025-01-02",
    data: [{ ...payment, runningBalance: 60 }],
  });
  client.setQueryData(customerKeys.balances(), {
    c1: { outstanding: 60, ageDays: 4 },
  });
  client.setQueryData(dashboardKeys.metrics(), {
    totalBalance: 60,
    monthlyNet: 0,
  });
  client.setQueryData(dashboardKeys.analytics(), {
    trend: [{ month: "2025-01", credit: 100, debit: 40 }],
    topDebtors: [{ customerId, outstanding: 60, ageDays: 4 }],
    totalReceivables: 60,
  });
  client.setQueryData(dashboardKeys.recentTransactions(), [payment, sale]);
  client.setQueryData(collectionKeys.list("age"), []);
  client.setQueryData(statementKeys.customer(customerId), {});
  return client;
}
test("an edit on page two changes every later balance and only in-range totals", async () => {
  const client = seed();
  await reconcileTransactions(client, [
    { kind: "updated", tx: { ...sale, amount: 150 } },
  ]);
  expect(client.getQueryData(history)).toMatchObject({
    pages: [
      { totalCredit: 150, totalAmount: 190, data: [{ runningBalance: 110 }] },
      { totalCredit: 150, data: [{ amount: 150, runningBalance: 150 }] },
    ],
  });
  expect(client.getQueryData(range)).toMatchObject({
    totalCredit: 0,
    totalAmount: 40,
    data: [{ runningBalance: 110 }],
  });
  expect(client.getQueryData(customerKeys.balances())).toMatchObject({
    c1: { outstanding: 110 },
  });
  expect(client.getQueryData(dashboardKeys.metrics())).toEqual({
    totalBalance: 110,
    monthlyNet: 0,
  });
  expect(client.getQueryData(dashboardKeys.analytics())).toMatchObject({
    totalReceivables: 110,
    trend: [{ credit: 150 }],
    topDebtors: [{ outstanding: 110 }],
  });
  for (const key of [
    collectionKeys.list("age"),
    statementKeys.customer(customerId),
  ])
    expect(client.getQueryState(key)?.isInvalidated).toBe(true);
});
test("deleting an older credit clears the debtor and adjusts the later payment", async () => {
  const client = seed();
  await reconcileTransactions(client, [{ kind: "deleted", id: sale.id }]);
  expect(client.getQueryData(history)).toMatchObject({
    pages: [
      { total: 1, data: [{ runningBalance: -40 }] },
      { total: 1, data: [] },
    ],
  });
  expect(client.getQueryData(dashboardKeys.analytics())).toMatchObject({
    topDebtors: [],
    totalReceivables: 0,
  });
  expect(client.getQueryData(customerKeys.balances())).toEqual({
    c1: { outstanding: -40, ageDays: null },
  });
  expect(client.getQueryData(dashboardKeys.recentTransactions())).toEqual([
    payment,
  ]);
});
test("replaying creates counts once across views and respects the end date", async () => {
  const client = seed();
  const tx = {
    ...payment,
    id: "3",
    createdAt: new Date().toISOString(),
    amount: 70,
  };
  const change = { kind: "created" as const, tx };
  await reconcileTransactions(client, [
    change,
    change,
    { kind: "created", tx: sale },
  ]);
  await reconcileTransactions(client, [change]);
  expect(client.getQueryData(history)).toMatchObject({
    pages: [
      {
        total: 3,
        totalDebit: 110,
        data: [{ runningBalance: -10 }, { runningBalance: 60 }],
      },
      { total: 3 },
    ],
  });
  expect(client.getQueryData(range)).toMatchObject({
    total: 1,
    totalDebit: 40,
  });
  expect(client.getQueryData(dashboardKeys.metrics())).toEqual({
    totalBalance: -10,
    monthlyNet: -70,
  });
  expect(client.getQueryData(dashboardKeys.analytics())).toMatchObject({
    totalReceivables: 0,
  });
});
test("a credit converted to payment changes both trend columns", async () => {
  const client = seed();
  await reconcileTransactions(client, [
    { kind: "updated", tx: { ...sale, type: "debit", amount: 25 } },
  ]);
  expect(client.getQueryData(dashboardKeys.analytics())).toMatchObject({
    trend: [{ credit: 0, debit: 65 }],
    totalReceivables: 0,
  });
  expect(client.getQueryData(dashboardKeys.metrics())).toMatchObject({
    totalBalance: -65,
  });
});

test("a replay counts once when the dashboard is the only cached view", async () => {
  const client = new QueryClient();
  client.setQueryData(dashboardKeys.metrics(), {
    totalBalance: 0,
    monthlyNet: 0,
  });
  await reconcileTransactions(client, [{ kind: "created", tx: sale }]);
  await reconcileTransactions(client, [{ kind: "created", tx: sale }]);
  expect(client.getQueryData(dashboardKeys.metrics())).toEqual({
    totalBalance: 100,
    monthlyNet: 0,
  });
  await reconcileTransactions(client, [{ kind: "deleted", id: sale.id }]);
  expect(client.getQueryData(dashboardKeys.metrics())).toEqual({
    totalBalance: 0,
    monthlyNet: 0,
  });
});
