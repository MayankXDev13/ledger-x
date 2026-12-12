import { and, eq, isNull } from "drizzle-orm";
import { customers, transactions } from "../db/schema";
import type { Db } from "../db";

export type LedgerEntry = {
  customerId: string;
  amount: number;
  type: "credit" | "debit";
  createdAt: Date | string;
};

export type CustomerReceivable = {
  customerId: string;
  totalCredit: number;
  totalDebit: number;
  balance: number;
  oldestUnpaidCreditAt: Date | null;
  ageDays: number | null;
};

const DAY_MS = 24 * 60 * 60 * 1000;

function toDate(value: Date | string): Date {
  return value instanceof Date ? value : new Date(value);
}

/**
 * Per-customer balance plus the age of the oldest unpaid credit under
 * first-in-first-out application of payments.
 *
 * FIFO means payments (debit entries) are applied to the oldest credits
 * first, so the "oldest unpaid credit" is the first credit whose cumulative
 * amount exceeds the total paid.
 */
export function computeReceivables(
  entries: LedgerEntry[],
  now: Date = new Date(),
): Map<string, CustomerReceivable> {
  type Acc = {
    totalCredit: number;
    totalDebit: number;
    credits: { amount: number; createdAt: Date }[];
  };

  const byCustomer = new Map<string, Acc>();

  for (const entry of entries) {
    const acc = byCustomer.get(entry.customerId) ?? {
      totalCredit: 0,
      totalDebit: 0,
      credits: [],
    };

    if (entry.type === "credit") {
      acc.totalCredit += entry.amount;
      acc.credits.push({
        amount: entry.amount,
        createdAt: toDate(entry.createdAt),
      });
    } else {
      acc.totalDebit += entry.amount;
    }

    byCustomer.set(entry.customerId, acc);
  }

  const result = new Map<string, CustomerReceivable>();

  for (const [customerId, acc] of byCustomer) {
    const balance = acc.totalCredit - acc.totalDebit;
    let oldestUnpaidCreditAt: Date | null = null;

    if (acc.totalCredit > acc.totalDebit) {
      const credits = [...acc.credits].sort(
        (a, b) => a.createdAt.getTime() - b.createdAt.getTime(),
      );
      let cumulative = 0;

      for (const credit of credits) {
        cumulative += credit.amount;
        if (cumulative > acc.totalDebit) {
          oldestUnpaidCreditAt = credit.createdAt;
          break;
        }
      }
    }

    const ageDays = oldestUnpaidCreditAt
      ? Math.max(
          0,
          Math.floor((now.getTime() - oldestUnpaidCreditAt.getTime()) / DAY_MS),
        )
      : null;

    result.set(customerId, {
      customerId,
      totalCredit: acc.totalCredit,
      totalDebit: acc.totalDebit,
      balance,
      oldestUnpaidCreditAt,
      ageDays,
    });
  }

  return result;
}

export type AgingBuckets = {
  "0-30": number;
  "31-60": number;
  "60+": number;
};

export function bucketAge(ageDays: number): keyof AgingBuckets {
  if (ageDays <= 30) return "0-30";
  if (ageDays <= 60) return "31-60";
  return "60+";
}

export function agingBuckets(
  receivables: Iterable<CustomerReceivable>,
): AgingBuckets {
  const buckets: AgingBuckets = { "0-30": 0, "31-60": 0, "60+": 0 };

  for (const receivable of receivables) {
    if (receivable.balance <= 0 || receivable.ageDays === null) continue;
    buckets[bucketAge(receivable.ageDays)] += receivable.balance;
  }

  return buckets;
}

const TOP_DEBTORS_LIMIT = 10;

function monthKey(date: Date): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

function monthlyTrend(activeEntries: LedgerEntry[], now: Date) {
  const keys: string[] = [];
  for (let offset = 11; offset >= 0; offset -= 1) {
    keys.push(
      monthKey(
        new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - offset, 1)),
      ),
    );
  }

  const trend = keys.map((month) => ({ month, credit: 0, debit: 0 }));
  const monthIndex = new Map(keys.map((key, index) => [key, index]));

  for (const entry of activeEntries) {
    const index = monthIndex.get(monthKey(new Date(entry.createdAt)));
    if (index === undefined) continue;

    if (entry.type === "credit") trend[index].credit += entry.amount;
    else trend[index].debit += entry.amount;
  }

  return trend;
}

// The balance map includes settled and overpaid customers. Collection and
// debtor rankings use the same positive subset, while trends use all entries.
export async function readReceivables(
  db: Db,
  userId: string,
  now = new Date(),
) {
  const active = and(eq(customers.userId, userId), isNull(customers.deletedAt));
  const [people, entries] = await db.transaction(
    async (tx) => {
      const people = await tx
        .select({
          id: customers.id,
          name: customers.name,
          phone: customers.phone,
        })
        .from(customers)
        .where(active);
      const entries = await tx
        .select({
          customerId: transactions.customerId,
          amount: transactions.amount,
          type: transactions.type,
          createdAt: transactions.createdAt,
        })
        .from(transactions)
        .innerJoin(customers, eq(transactions.customerId, customers.id))
        .where(
          and(
            active,
            eq(transactions.userId, userId),
            isNull(transactions.deletedAt),
          ),
        );
      return [people, entries] as const;
    },
    { isolationLevel: "repeatable read", accessMode: "read only" },
  );

  const byCustomer = computeReceivables(entries, now);
  const rows = people.map(({ id: customerId, name, phone }) => {
    const r = byCustomer.get(customerId);
    return {
      customerId,
      name,
      phone,
      outstanding: r?.balance ?? 0,
      ageDays: r?.ageDays ?? null,
      oldestUnpaidCreditAt: r?.oldestUnpaidCreditAt ?? null,
    };
  });
  const positive = rows.filter((row) => row.outstanding > 0);
  const totalReceivables = positive.reduce(
    (sum, row) => sum + row.outstanding,
    0,
  );
  function sorted(sort: "age" | "amount") {
    return [...positive].sort((a, b) =>
      sort === "age"
        ? (b.ageDays ?? 0) - (a.ageDays ?? 0)
        : b.outstanding - a.outstanding,
    );
  }
  return {
    balances: () =>
      Object.fromEntries(
        rows.map(({ customerId, outstanding, ageDays }) => [
          customerId,
          { outstanding, ageDays },
        ]),
      ),
    collection: (sort: "age" | "amount") => ({
      data: sorted(sort),
      totalReceivables,
      sort,
    }),
    analytics: () => ({
      trend: monthlyTrend(entries, now),
      topDebtors: sorted("amount")
        .slice(0, TOP_DEBTORS_LIMIT)
        .map(({ customerId, name, outstanding, ageDays }) => ({
          customerId,
          name,
          outstanding,
          ageDays,
        })),
      aging: agingBuckets(byCustomer.values()),
      totalReceivables,
    }),
  };
}
