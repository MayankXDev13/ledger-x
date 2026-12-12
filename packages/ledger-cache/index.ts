import type { InfiniteData, QueryClient } from "@tanstack/react-query";
import {
  collectionKeys,
  customerKeys,
  dashboardKeys,
  statementKeys,
  transactionKeys,
} from "./keys";

type Transaction = {
  id: string;
  customerId: string;
  type: "credit" | "debit";
  amount: number;
  createdAt: string;
  runningBalance?: number;
  deletedAt?: string | null;
};
type Change =
  | { kind: "created" | "updated"; tx: Transaction }
  | { kind: "deleted"; id: string };
type Page = {
  page: number;
  pageSize: number;
  data: Transaction[];
  total: number;
  totalCredit: number;
  totalDebit: number;
  totalAmount: number;
  start?: string | null;
  end?: string | null;
};
type Balance = { outstanding: number; ageDays: number | null };
type Metrics = { totalBalance: number; monthlyNet: number };
type Analytics = {
  trend: { month: string; credit: number; debit: number }[];
  topDebtors: (Balance & { customerId: string })[];
  totalReceivables: number;
};

function amount(tx: Transaction | undefined, type: Transaction["type"]) {
  return tx?.type === type ? tx.amount : 0;
}
function compare(a: Transaction, b: Transaction) {
  return (
    Date.parse(a.createdAt) - Date.parse(b.createdAt) ||
    a.id.localeCompare(b.id)
  );
}

function findPrevious(client: QueryClient, id: string) {
  for (const [, history] of client.getQueriesData<InfiniteData<Page>>({
    queryKey: [...transactionKeys.all, "customer-infinite"],
  })) {
    for (const page of history?.pages ?? []) {
      const row = page.data.find((t) => t.id === id);
      if (row) return row;
    }
  }
  for (const [, page] of client.getQueriesData<Page>({
    queryKey: [...transactionKeys.all, "customer"],
  })) {
    const row = page?.data.find((t) => t.id === id);
    if (row) return row;
  }
  return (
    client.getQueryData<Transaction>(transactionKeys.detail(id)) ??
    client
      .getQueryData<Transaction[]>(dashboardKeys.recentTransactions())
      ?.find((t) => t.id === id)
  );
}

function patch(client: QueryClient, change: Change) {
  const next = change.kind === "deleted" ? undefined : change.tx;
  const id = change.kind === "deleted" ? change.id : change.tx.id;
  const previous = findPrevious(client, id);
  // A replay may return an already visible (or subsequently deleted) row.
  if (change.kind === "created" && (previous || change.tx.deletedAt)) return;
  if (change.kind !== "created" && !previous) return;
  const tx = change.kind === "deleted" ? previous! : change.tx;
  const { customerId } = tx;
  const credit = amount(next, "credit") - amount(previous, "credit");
  const debit = amount(next, "debit") - amount(previous, "debit");
  const delta = credit - debit;
  const count = Number(!!next) - Number(!!previous);

  function patchPage(page: Page, infinite: boolean): Page {
    const end =
      page.end &&
      (page.end.length === 10 ? page.end + "T23:59:59.999Z" : page.end);
    if (end && Date.parse(tx.createdAt) > Date.parse(end)) return page;
    // An earlier edit changes the opening balance, but not the range totals.
    const before =
      page.start && Date.parse(tx.createdAt) < Date.parse(page.start);
    let data = page.data.flatMap((row) => {
      if (row.id === id && !next) return [];
      if (compare(row, tx) < 0 && row.id !== id) return [row];
      const runningBalance =
        row.runningBalance === undefined
          ? undefined
          : row.runningBalance + delta;
      return [
        row.id === id
          ? {
              ...row,
              ...next,
              runningBalance: next?.runningBalance ?? runningBalance,
            }
          : { ...row, runningBalance },
      ];
    });
    if (before) return { ...page, data };
    if (change.kind === "created" && page.page === 1) {
      const first = page.data[0];
      const prior =
        first?.runningBalance ??
        (page.start ? undefined : page.totalCredit - page.totalDebit);
      // Avoid guessing an opening balance for an empty date-filtered page.
      if (!first || compare(tx, first) > 0) {
        data.unshift({
          ...tx,
          runningBalance:
            tx.runningBalance ??
            (prior === undefined ? undefined : prior + delta),
        });
        if (!infinite) data = data.slice(0, page.pageSize);
      }
    }
    return {
      ...page,
      data,
      total: page.total + count,
      totalCredit: page.totalCredit + credit,
      totalDebit: page.totalDebit + debit,
      totalAmount: page.totalAmount + credit + debit,
    };
  }

  client.setQueriesData<InfiniteData<Page>>(
    { queryKey: transactionKeys.byCustomerInfinite(customerId) },
    (old) =>
      old && { ...old, pages: old.pages.map((page) => patchPage(page, true)) },
  );
  client.setQueriesData<Page>(
    { queryKey: transactionKeys.byCustomer(customerId) },
    (old) => old && patchPage(old, false),
  );
  if (change.kind === "deleted")
    client.removeQueries({ queryKey: transactionKeys.detail(id), exact: true });
  else {
    // Keep the canonical response even when only aggregate views are mounted.
    // A replay of the same ID can then be recognized without a history page.
    client.setQueryData(transactionKeys.detail(id), change.tx);
  }
  client.setQueryData<Transaction[]>(
    dashboardKeys.recentTransactions(),
    (old) => {
      if (!old) return old;
      if (change.kind === "created")
        return [tx, ...old].sort((a, b) => compare(b, a)).slice(0, 5);
      return old.flatMap((row) => (row.id !== id ? [row] : next ? [next] : []));
    },
  );
  if (!delta) return;
  const balances = client.getQueryData<Record<string, Balance>>(
    customerKeys.balances(),
  );
  const prior = balances?.[customerId];
  function adjust<T extends Balance>(row: T) {
    const outstanding = row.outstanding + delta;
    return {
      ...row,
      outstanding,
      ageDays: outstanding <= 0 ? null : (row.ageDays ?? 0),
    };
  }
  if (balances)
    client.setQueryData(customerKeys.balances(), {
      ...balances,
      [customerId]: adjust(prior ?? { outstanding: 0, ageDays: null }),
    });
  const month = new Date(tx.createdAt).toISOString().slice(0, 7);
  client.setQueryData<Metrics>(
    dashboardKeys.metrics(),
    (old) =>
      old && {
        ...old,
        totalBalance: old.totalBalance + delta,
        monthlyNet:
          old.monthlyNet +
          (month === new Date().toISOString().slice(0, 7) ? delta : 0),
      },
  );
  client.setQueryData<Analytics>(dashboardKeys.analytics(), (old) => {
    if (!old) return old;
    const outstanding =
      prior?.outstanding ??
      old.topDebtors.find((d) => d.customerId === customerId)?.outstanding ??
      0;
    const receivableDelta =
      Math.max(0, outstanding + delta) - Math.max(0, outstanding);
    return {
      ...old,
      trend: old.trend.map((p) =>
        p.month === month
          ? {
              ...p,
              credit: Math.max(0, p.credit + credit),
              debit: Math.max(0, p.debit + debit),
            }
          : p,
      ),
      topDebtors: old.topDebtors
        .map((d) => (d.customerId === customerId ? adjust(d) : d))
        .filter((d) => d.outstanding > 0)
        .sort((a, b) => b.outstanding - a.outstanding),
      totalReceivables: Math.max(0, old.totalReceivables + receivableDelta),
    };
  });
}

// Patch synchronously, then reconcile server-owned projections (including FIFO
// aging, debtor ranking and pagination) once per batch, including queue replay.
export async function reconcileTransactions(
  client: QueryClient,
  changes: readonly Change[],
  customersChanged = false,
) {
  for (const change of changes) patch(client, change);
  const keys = [
    transactionKeys.all,
    customersChanged ? customerKeys.all : customerKeys.balances(),
    dashboardKeys.all,
    collectionKeys.all,
    statementKeys.all,
  ];
  await Promise.all(
    keys.map((queryKey) => client.invalidateQueries({ queryKey })),
  );
}
