import {
  and,
  asc,
  desc,
  eq,
  getTableColumns,
  gte,
  isNull,
  lte,
  sql,
} from "drizzle-orm";
import type { Db } from "../db";
import { customers, transactions as t } from "../db/schema";
import { parseEndDate, type TransactionListQuery } from "../validators";
import { ApiError } from "./errors";

type Range = Pick<TransactionListQuery, "start" | "end">;

// Both representations read one consistent snapshot. The window is evaluated
// before LIMIT/OFFSET, and the opening balance includes all preceding entries.
function readLedger(
  db: Db,
  userId: string,
  id: string,
  range: Range | TransactionListQuery,
) {
  return db.transaction(
    async (tx) => {
      const page = "page" in range ? range : undefined;
      const owner = and(
        eq(customers.id, id),
        eq(customers.userId, userId),
        isNull(customers.deletedAt),
      );
      const throughEnd = and(
        owner,
        eq(t.userId, userId),
        isNull(t.deletedAt),
        range.end ? lte(t.createdAt, parseEndDate(range.end)) : undefined,
      );
      const inRange = range.start
        ? gte(t.createdAt, new Date(range.start))
        : sql`true`;
      const signed = sql`case when ${t.type}='credit' then ${t.amount} else -${t.amount} end`;
      const order = page ? desc : asc;
      const entries = tx
        .select({
          ...getTableColumns(t),
          runningBalance: sql<number>`sum(${signed}) over (order by ${t.createdAt}, ${t.id})`,
        })
        .from(t)
        .innerJoin(customers, eq(t.customerId, customers.id))
        .where(and(throughEnd, inRange))
        .orderBy(order(t.createdAt), order(t.id));
      const rows = await (page
        ? entries.limit(page.pageSize).offset((page.page - 1) * page.pageSize)
        : entries);

      const [summary] = await tx
        .select({
          total: sql<number>`count(*) filter (where ${inRange})`,
          totalCredit: sql<number>`sum(${t.amount}) filter (where ${inRange} and ${t.type}='credit')`,
          totalDebit: sql<number>`sum(${t.amount}) filter (where ${inRange} and ${t.type}='debit')`,
          openingBalance: sql<number>`sum(${signed}) filter (where not (${inRange}))`,
        })
        .from(t)
        .innerJoin(customers, eq(t.customerId, customers.id))
        .where(throughEnd);

      const openingBalance = Number(summary.openingBalance ?? 0);
      const totalCredit = Number(summary.totalCredit ?? 0);
      const totalDebit = Number(summary.totalDebit ?? 0);
      const data = rows.map((row) => ({
        ...row,
        runningBalance: openingBalance + Number(row.runningBalance ?? 0),
      }));
      const common = {
        start: range.start ?? null,
        end: range.end ?? null,
        totalCredit,
        totalDebit,
      };
      if (page)
        return {
          ...common,
          page: page.page,
          pageSize: page.pageSize,
          total: Number(summary.total),
          totalAmount: totalCredit + totalDebit,
          data,
        };

      const [customer] = await tx
        .select({
          id: customers.id,
          name: customers.name,
          phone: customers.phone,
        })
        .from(customers)
        .where(owner)
        .limit(1);
      if (!customer) throw new ApiError(404, "Customer not found");
      return {
        ...common,
        customer,
        openingBalance,
        closingBalance: openingBalance + totalCredit - totalDebit,
        entries: data.map(
          ({
            id,
            createdAt: date,
            type,
            amount,
            paymentMethod,
            note,
            runningBalance,
          }) => ({
            id,
            date,
            type,
            amount,
            paymentMethod,
            note,
            runningBalance,
          }),
        ),
      };
    },
    { isolationLevel: "repeatable read", accessMode: "read only" },
  );
}

export function customerLedger(db: Db, userId: string, id: string) {
  return {
    history: (query: TransactionListQuery) => readLedger(db, userId, id, query),
    statement: (range: Range) => readLedger(db, userId, id, range),
  };
}
