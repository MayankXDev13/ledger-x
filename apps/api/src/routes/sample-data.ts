import { Hono } from "hono";
import { and, eq, isNull, sql } from "drizzle-orm";
import { customers, transactions } from "../db/schema";
import { ensureDefaultBook } from "../lib/books";
import { writeAudit } from "../lib/audit";
import { isEnabled, readFeatureFlags } from "../lib/feature-flags";
import { ApiError } from "../lib/errors";
import type { AppEnv } from "../types/hono";

const sampleDataApp = new Hono<AppEnv>();

const SAMPLE_CUSTOMERS = [
  { name: "Sample — Ramesh Kirana", phone: "9000000001" },
  { name: "Sample — Sunita Tailors", phone: "9000000002" },
  { name: "Sample — Arjun Repairs", phone: "9000000003" },
];

// POST /sample-data - Seed clearly labeled demo customers and entries.
sampleDataApp.post("/", async (ctx) => {
  const user = ctx.get("user");
  const { withDb } = ctx.get("deps");

  const flags = await withDb(ctx, (db) => readFeatureFlags(db));
  if (!isEnabled(flags, "sample_data")) {
    throw new ApiError(403, "Sample data is disabled");
  }

  const result = await withDb(ctx, (db) =>
    db.transaction(async (tx) => {
      // Idempotency guard: if sample customers already exist for this user,
      // return them instead of inserting unbounded duplicates.
      const existingCustomers = await tx
        .select()
        .from(customers)
        .where(
          and(
            eq(customers.userId, user.id),
            eq(customers.isSample, true),
            isNull(customers.deletedAt),
          ),
        );

      if (existingCustomers.length > 0) {
        const existingTransactions = await tx
          .select()
          .from(transactions)
          .where(
            and(
              eq(transactions.userId, user.id),
              eq(transactions.isSample, true),
              isNull(transactions.deletedAt),
            ),
          );
        return {
          customers: existingCustomers,
          transactions: existingTransactions,
          alreadySeeded: true,
        };
      }

      const book = await ensureDefaultBook(tx, user.id);

      const createdCustomers = await tx
        .insert(customers)
        .values(
          SAMPLE_CUSTOMERS.map((customer) => ({
            userId: user.id,
            bookId: book.id,
            name: customer.name,
            phone: customer.phone,
            isSample: true,
          })),
        )
        .returning();

      const createdTransactions = createdCustomers.length
        ? await tx
            .insert(transactions)
            .values(
              createdCustomers.flatMap((customer, index) => [
                {
                  userId: user.id,
                  bookId: book.id,
                  customerId: customer.id,
                  amount: 25000 + index * 15000,
                  type: "credit" as const,
                  isSample: true,
                  note: "Sample credit",
                },
                {
                  userId: user.id,
                  bookId: book.id,
                  customerId: customer.id,
                  amount: 10000,
                  type: "debit" as const,
                  paymentMethod: "cash" as const,
                  isSample: true,
                  note: "Sample payment",
                },
              ]),
            )
            .returning()
        : [];

      return {
        customers: createdCustomers,
        transactions: createdTransactions,
        alreadySeeded: false,
      };
    }),
  );

  if (!result.alreadySeeded) {
    await writeAudit(ctx, {
      actorUserId: user.id,
      action: "sample.create",
      entityType: "sample_data",
      entityId: user.id,
      metadata: { customers: result.customers.length },
    });
  }

  return ctx.json(
    { customers: result.customers, transactions: result.transactions },
    result.alreadySeeded ? 200 : 201,
  );
});

// DELETE /sample-data - Remove only the sample records; real data is untouched.
// Always permitted even when sample_data seeding is disabled so users can clean
// up previously seeded sample records.
sampleDataApp.delete("/", async (ctx) => {
  const user = ctx.get("user");
  const { withDb } = ctx.get("deps");

  await withDb(ctx, (db) =>
    db.transaction(async (tx) => {
      await tx
        .delete(transactions)
        .where(
          and(
            eq(transactions.userId, user.id),
            eq(transactions.isSample, true),
          ),
        );

      // Preserve any sample customer that now has real (non-sample) transactions
      // so ON DELETE CASCADE never wipes user-entered data.
      await tx
        .update(customers)
        .set({ isSample: false, updatedAt: new Date() })
        .where(
          and(
            eq(customers.userId, user.id),
            eq(customers.isSample, true),
            sql`EXISTS (
              SELECT 1 FROM ${transactions}
              WHERE ${transactions.customerId} = ${customers.id}
                AND ${transactions.isSample} = false
            )`,
          ),
        );

      await tx
        .delete(customers)
        .where(
          and(
            eq(customers.userId, user.id),
            eq(customers.isSample, true),
            sql`NOT EXISTS (
              SELECT 1 FROM ${transactions}
              WHERE ${transactions.customerId} = ${customers.id}
                AND ${transactions.isSample} = false
            )`,
          ),
        );
    }),
  );

  await writeAudit(ctx, {
    actorUserId: user.id,
    action: "sample.delete",
    entityType: "sample_data",
    entityId: user.id,
  });

  return ctx.json({ success: true });
});

export default sampleDataApp;
