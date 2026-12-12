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
type Customer = {
  id: string;
  name: string;
  phone: string;
  deletedAt?: string | null;
};
type Collection = {
  data: (Balance & {
    customerId: string;
    name: string;
    phone: string;
    oldestUnpaidCreditAt: string | null;
  })[];
  totalReceivables: number;
  sort: "amount" | "age";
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

// Derive all three figures from one snapshot, even if metrics and analytics
// were refreshed at different times.
export function summarizeBalances(balances: Record<string, Balance>) {
  let collect = 0;
  let advances = 0;
  for (const { outstanding } of Object.values(balances)) {
    collect += Math.max(0, outstanding);
    advances += Math.max(0, -outstanding);
  }
  return { collect, advances, net: collect - advances };
}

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
    queryKey: transactionKeys.histories(),
  })) {
    for (const page of history?.pages ?? []) {
      const row = page.data.find((t) => t.id === id);
      if (row) return row;
    }
  }
  for (const [, page] of client.getQueriesData<Page>({
    queryKey: transactionKeys.pages(),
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

// QueryClient.clear() detaches in-flight mutations on sign-out. Their network
// promises can still resolve, so only publish results for a retained mutation.
export function trackMutation(client: QueryClient) {
  const current = (): boolean =>
    client
      .getMutationCache()
      .getAll()
      .some((mutation) => mutation.state.context === current);
  return current;
}

function historyBalance(client: QueryClient, customerId: string) {
  const pages = [
    ...client
      .getQueriesData<InfiniteData<Page>>({
        queryKey: transactionKeys.byCustomerInfinite(customerId),
      })
      .map(([, value]) => value?.pages[0]),
    ...client
      .getQueriesData<Page>({
        queryKey: transactionKeys.byCustomer(customerId),
      })
      .map(([, value]) => value),
  ];
  const full = pages.find((page) => page && !page.start && !page.end);
  return full && full.totalCredit - full.totalDebit;
}

function patchCollection(
  client: QueryClient,
  tx: Transaction,
  delta: number,
  prior: number | undefined,
) {
  const customerId = tx.customerId;
  client.setQueriesData<Collection>({ queryKey: collectionKeys.all }, (old) => {
    if (!old) return old;
    const existing = old.data.find((row) => row.customerId === customerId);
    // A missing collection row can be an advance. Wait for the server if
    // neither a signed starting balance nor a positive row is available.
    const starting = prior ?? existing?.outstanding;
    if (starting === undefined) return old;
    const outstanding = starting + delta;
    const data = old.data.filter((row) => row.customerId !== customerId);
    if (outstanding > 0) {
      const customer =
        existing ??
        client.getQueryData<Customer>(customerKeys.detail(customerId)) ??
        client
          .getQueryData<Customer[]>(customerKeys.lists())
          ?.find((c) => c.id === customerId);
      if (!customer) return old;
      data.push({
        customerId,
        name: customer.name,
        phone: customer.phone,
        outstanding,
        ageDays: existing?.ageDays ?? 0,
        oldestUnpaidCreditAt: existing?.oldestUnpaidCreditAt ?? tx.createdAt,
      });
      data.sort((a, b) =>
        old.sort === "age"
          ? (b.ageDays ?? 0) - (a.ageDays ?? 0)
          : b.outstanding - a.outstanding,
      );
    }
    return {
      ...old,
      data,
      totalReceivables:
        old.totalReceivables -
        (existing?.outstanding ?? 0) +
        Math.max(0, outstanding),
    };
  });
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

  const balances = client.getQueryData<Record<string, Balance>>(
    customerKeys.balances(),
  );
  const prior = balances?.[customerId];
  const priorAmount = prior?.outstanding ?? historyBalance(client, customerId);

  function patchPage(page: Page, infinite: boolean, insert = false): Page {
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
    if (change.kind === "created" && insert) {
      // Derive the new running balance from an adjacent row in the original
      // sequence. The previous row in display order is chronologically newer.
      const index = page.data.filter((row) => compare(row, tx) > 0).length;
      const older = page.data[index];
      const newer = page.data[index - 1];
      let runningBalance = tx.runningBalance;
      if (runningBalance === undefined) {
        if (older?.runningBalance !== undefined)
          runningBalance = older.runningBalance + delta;
        else if (newer?.runningBalance !== undefined)
          runningBalance =
            newer.runningBalance -
            amount(newer, "credit") +
            amount(newer, "debit") +
            delta;
        else if (index === 0 && page.page === 1 && !page.start)
          runningBalance = page.totalCredit - page.totalDebit + delta;
      }
      data.splice(index, 0, { ...tx, runningBalance });
      if (!infinite) data = data.slice(0, page.pageSize);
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
    (old) => {
      if (!old) return old;
      const index = old.pages.findIndex((page) =>
        page.data.some((row) => compare(tx, row) > 0),
      );
      const target = index === -1 ? old.pages.length - 1 : index;
      return {
        ...old,
        pages: old.pages.map((page, i) => patchPage(page, true, i === target)),
      };
    },
  );
  client.setQueriesData<Page>(
    { queryKey: transactionKeys.byCustomer(customerId) },
    (old) =>
      old &&
      patchPage(
        old,
        false,
        old.page === 1 ||
          (!!old.data.length &&
            compare(tx, old.data[0]) < 0 &&
            (compare(tx, old.data[old.data.length - 1]) > 0 ||
              old.page * old.pageSize >= old.total)),
      ),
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
  patchCollection(client, tx, delta, priorAmount);
  function adjust<T extends Balance>(row: T) {
    const outstanding = row.outstanding + delta;
    return {
      ...row,
      outstanding,
      ageDays: outstanding <= 0 ? null : (row.ageDays ?? 0),
    };
  }
  if (balances && priorAmount !== undefined)
    client.setQueryData(customerKeys.balances(), {
      ...balances,
      [customerId]: adjust(
        prior ?? { outstanding: priorAmount, ageDays: null },
      ),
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
      priorAmount ??
      old.topDebtors.find((d) => d.customerId === customerId)?.outstanding;
    const receivableDelta = outstanding === undefined
      ? 0
      : Math.max(0, outstanding + delta) - Math.max(0, outstanding);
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
  customers: readonly Customer[] = [],
) {
  for (const customer of customers) {
    if (customer.deletedAt) continue;
    // Only newly created customers have a known zero opening balance.
    client.setQueryData<Record<string, Balance>>(customerKeys.balances(), (old) =>
      old && !old[customer.id]
        ? { ...old, [customer.id]: { outstanding: 0, ageDays: null } }
        : old,
    );
    client.setQueryData(customerKeys.detail(customer.id), customer);
    client.setQueryData<Customer[]>(
      customerKeys.lists(),
      (old) =>
        old && [customer, ...old.filter((row) => row.id !== customer.id)],
    );
  }
  for (const change of changes) patch(client, change);
  const keys = [
    transactionKeys.all,
    customerKeys.all,
    dashboardKeys.all,
    collectionKeys.all,
    statementKeys.all,
  ];
  await Promise.all(
    keys.map((queryKey) => client.invalidateQueries({ queryKey })),
  );
}
