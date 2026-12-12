import { expect, test } from "bun:test";
import {
  QueryClient,
  MutationObserver,
  QueryObserver,
} from "@tanstack/react-query";
import { reconcileTransactions, trackMutation } from "./index";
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
  client.setQueryData(collectionKeys.list("age"), {
    data: [
      {
        customerId,
        name: "Shop",
        phone: "1",
        outstanding: 60,
        ageDays: 4,
        oldestUnpaidCreditAt: sale.createdAt,
      },
    ],
    totalReceivables: 60,
    sort: "age",
  });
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

test("mutation responses from a cleared session cannot repopulate another user's ledger", async () => {
  for (const signOut of [true, false]) {
    const client = new QueryClient();
    let resolve!: (tx: typeof sale) => void;
    let started!: () => void;
    const sent = new Promise<void>((ready) => {
      started = ready;
    });
    const response = new Promise<typeof sale>((done) => {
      resolve = done;
    });
    const mutation = new MutationObserver(client, {
      mutationFn: async () => {
        started();
        return response;
      },
      onMutate: () => trackMutation(client),
      onSuccess: async (tx, _variables, current) => {
        if (current?.())
          await reconcileTransactions(client, [{ kind: "created", tx }]);
      },
    });
    const done = mutation.mutate();
    await sent;
    if (signOut) client.clear();
    client.setQueryData(dashboardKeys.metrics(), {
      totalBalance: 0,
      monthlyNet: 0,
    });
    client.setQueryData(dashboardKeys.recentTransactions(), []);
    resolve(sale);
    await done;
    expect(client.getQueryData(dashboardKeys.metrics())).toMatchObject({
      totalBalance: signOut ? 0 : 100,
    });
    expect(client.getQueryData(dashboardKeys.recentTransactions())).toEqual(
      signOut ? [] : [sale],
    );
    expect(client.getQueryData(transactionKeys.detail(sale.id))).toEqual(
      signOut ? undefined : sale,
    );
  }
});

test("tied and older creates appear in order across loaded pages", async () => {
  const client = seed();
  await reconcileTransactions(client, [
    { kind: "created", tx: { ...sale, id: "0", amount: 20 } },
    { kind: "created", tx: { ...payment, id: "11", amount: 15 } },
  ]);
  const data = client.getQueryData<{
    pages: { data: { id: string; runningBalance: number }[] }[];
  }>(history)!;
  expect(
    data.pages.flatMap((p) => p.data.map((t) => [t.id, t.runningBalance])),
  ).toEqual([
    ["2", 65],
    ["11", 105],
    ["1", 120],
    ["0", 20],
  ]);
  expect(data.pages).toMatchObject([{ total: 4 }, { total: 4 }]);
});

test("a payment outside the top debtors uses whole-history totals when balances are absent", async () => {
  const client = seed();
  client.removeQueries({ queryKey: customerKeys.balances() });
  client.setQueryData(dashboardKeys.analytics(), {
    trend: [],
    topDebtors: [],
    totalReceivables: 500,
  });
  await reconcileTransactions(client, [
    { kind: "created", tx: { ...payment, id: "3", amount: 20 } },
  ]);
  expect(client.getQueryData(dashboardKeys.analytics())).toMatchObject({
    totalReceivables: 480,
  });
  expect(client.getQueryData(collectionKeys.list("age"))).toMatchObject({
    totalReceivables: 40,
    data: [{ outstanding: 40 }],
  });
});

test("replay publishes the customer and collection before a slow refresh completes", async () => {
  const client = seed();
  const customer = { id: "new", name: "A", phone: "2" };
  client.setQueryData(customerKeys.lists(), []);
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const observer = new QueryObserver(client, {
    queryKey: collectionKeys.list("age"),
    staleTime: Infinity,
    queryFn: async () => {
      await gate;
      return client.getQueryData(collectionKeys.list("age"));
    },
  });
  const unsubscribe = observer.subscribe(() => {});
  const refreshing = reconcileTransactions(
    client,
    [{ kind: "created", tx: { ...sale, id: "3", customerId: customer.id } }],
    [customer],
  );
  expect(client.getQueryData(customerKeys.lists())).toEqual([customer]);
  expect(client.getQueryData(collectionKeys.list("age"))).toMatchObject({
    totalReceivables: 160,
    data: [{ outstanding: 60 }, { outstanding: 100, name: "A" }],
  });
  expect(observer.getCurrentResult().isFetching).toBe(true);
  release();
  await refreshing;
  unsubscribe();
  await reconcileTransactions(client, [
    { kind: "updated", tx: { ...sale, amount: 120 } },
  ]);
  for (const key of [customerKeys.lists(), customerKeys.detail(customer.id)])
    expect(client.getQueryState(key)?.isInvalidated).toBe(true);
});

test("sync never assumes a zero balance from an absent collection row", async () => {
  const client = seed();
  client.setQueryData(customerKeys.lists(), [{ id: "advance", name: "A", phone: "1" }]);
  await reconcileTransactions(client, [
    { kind: "created", tx: { ...sale, id: "new-sale", customerId: "advance", amount: 200 } },
  ]);
  expect(client.getQueryData(customerKeys.balances())).not.toHaveProperty("advance");
  expect(client.getQueryData(collectionKeys.list("age"))).toMatchObject({
    totalReceivables: 60,
    data: [{ customerId }],
  });
  expect(client.getQueryData(dashboardKeys.analytics())).toMatchObject({ totalReceivables: 60 });
});

test("sync only adds the part of a sale that exceeds an advance to collection", async () => {
  const client = seed();
  client.setQueryData(customerKeys.lists(), [{ id: "advance", name: "A", phone: "1" }]);
  client.setQueryData(customerKeys.balances(), {
    c1: { outstanding: 60, ageDays: 4 },
    advance: { outstanding: -500, ageDays: null },
  });
  for (const [amount, expected] of [[200, -300], [500, 200]]) {
    await reconcileTransactions(client, [
      { kind: "created", tx: { ...sale, id: String(amount), customerId: "advance", amount } },
    ]);
    expect(client.getQueryData(customerKeys.balances())).toMatchObject({
      advance: { outstanding: expected },
    });
    const totalReceivables = 60 + Math.max(0, expected);
    expect(client.getQueryData(collectionKeys.list("age"))).toMatchObject({ totalReceivables });
    expect(client.getQueryData(dashboardKeys.analytics())).toMatchObject({ totalReceivables });
  }
});
