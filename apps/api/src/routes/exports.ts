import { Hono } from "hono";
import { and, eq, getTableColumns, isNull } from "drizzle-orm";
import { customers, transactions } from "../db/schema";
import {
  csvResponse,
  formatAmount,
  isExportable,
  toCsv,
} from "../lib/csv";
import { writeAudit } from "../lib/audit";
import { assertUuid } from "../validators";
import type { AppEnv } from "../types/hono";

const exportsApp = new Hono<AppEnv>();

function fileDate(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

// GET /exports/customers.csv - Non-deleted, non-sample customers as CSV.
exportsApp.get("/customers.csv", async (ctx) => {
  const user = ctx.get("user");
  const { withDb } = ctx.get("deps");

  const rows = (await withDb(ctx, (db) =>
    db
      .select()
      .from(customers)
      .where(
        and(
          eq(customers.userId, user.id),
          isNull(customers.deletedAt),
          eq(customers.isSample, false),
        ),
      ),
  )).filter((row) => isExportable(row));

  await writeAudit(ctx, {
    actorUserId: user.id,
    action: "account.export",
    entityType: "account",
    entityId: user.id,
    metadata: { kind: "customers.csv" },
  });

  const csv = toCsv(
    ["id", "name", "phone", "created_at", "updated_at"],
    rows.map((customer) => [
      customer.id,
      customer.name,
      customer.phone,
      customer.createdAt,
      customer.updatedAt,
    ]),
  );

  return csvResponse(`ledger-x-customers-${fileDate()}.csv`, csv);
});

// GET /exports/transactions.csv - Non-deleted, non-sample transactions as CSV.
// Supports optional ?customerId= to export transactions for a single customer.
exportsApp.get("/transactions.csv", async (ctx) => {
  const user = ctx.get("user");
  const { withDb } = ctx.get("deps");
  const rawCustomerId = ctx.req.query("customerId");
  const customerId = rawCustomerId
    ? assertUuid(rawCustomerId, "customerId")
    : undefined;

  const [txRows, customerRows] = await withDb(ctx, async (db) => {
    const conditions = [
      eq(transactions.userId, user.id),
      isNull(transactions.deletedAt),
      eq(transactions.isSample, false),
    ];
    if (customerId) {
      conditions.push(eq(transactions.customerId, customerId));
    }

    const txRows = (
      await db
        .select(getTableColumns(transactions))
        .from(transactions)
        .innerJoin(customers, eq(transactions.customerId, customers.id))
        .where(and(...conditions, isNull(customers.deletedAt)))
    ).filter((row) => isExportable(row));

    const customerRows = await db
      .select({ id: customers.id, name: customers.name })
      .from(customers)
      .where(and(eq(customers.userId, user.id), isNull(customers.deletedAt)));

    return [txRows, customerRows] as const;
  });

  const customerNames = new Map(
    customerRows.map((customer) => [customer.id, customer.name]),
  );
  const activeTxRows = txRows.filter((row) => customerNames.has(row.customerId));

  const targetCustomer = customerId
    ? customerRows.find((c) => c.id === customerId)
    : undefined;

  await writeAudit(ctx, {
    actorUserId: user.id,
    action: "account.export",
    entityType: customerId ? "customer" : "account",
    entityId: customerId ?? user.id,
    metadata: {
      kind: "transactions.csv",
      ...(customerId ? { customerId } : {}),
    },
  });

  const csv = toCsv(
    [
      "id",
      "customer_id",
      "customer_name",
      "type",
      "amount",
      "payment_method",
      "note",
      "created_at",
      "updated_at",
    ],
    activeTxRows.map((transaction) => [
      transaction.id,
      transaction.customerId,
      customerNames.get(transaction.customerId) ?? "",
      transaction.type,
      formatAmount(transaction.amount),
      transaction.paymentMethod ?? "",
      transaction.note ?? "",
      transaction.createdAt,
      transaction.updatedAt,
    ]),
  );

  const filePrefix = targetCustomer
    ? `ledger-x-${targetCustomer.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-transactions`
    : "ledger-x-transactions";

  return csvResponse(`${filePrefix}-${fileDate()}.csv`, csv);
});

export default exportsApp;
