import { Hono } from "hono";
import { and, eq, getTableColumns, isNull, sql } from "drizzle-orm";
import { customerLedger } from "../lib/customer-ledger";
import { customers, transactions } from "../db/schema";
import type { AppEnv } from "../types/hono";
import {
  assertUuid,
  createTransactionSchema,
  parseBody,
  parseQuery,
  transactionListQuerySchema,
  updateTransactionSchema,
} from "../validators";
import { ApiError, isUniqueViolation, validationResponse } from "../lib/errors";
import { writeAudit } from "../lib/audit";

const transactionsApp = new Hono<AppEnv>();

function transactionNotFound() {
  return new ApiError(404, "Transaction not found");
}

function activeCustomerExists(userId: string) {
  return sql`EXISTS (
    SELECT 1 FROM ${customers}
    WHERE ${customers.id} = ${transactions.customerId}
      AND ${customers.userId} = ${userId}
      AND ${customers.deletedAt} IS NULL
  )`;
}

// GET /transactions/customers/:id/transactions
// List transactions for a customer with pagination, date filter, excludes soft-deleted
transactionsApp.get("/customers/:id/transactions", async (ctx) => {
  const id = assertUuid(ctx.req.param("id"));
  const { data: query, error } = parseQuery(
    ctx.req.query(),
    transactionListQuerySchema,
  );
  if (error) return validationResponse(ctx, error);

  const user = ctx.get("user");
  const { withDb } = ctx.get("deps");
  const result = await withDb(ctx, (db) =>
    customerLedger(db, user.id, id).history(query),
  );

  return ctx.json(result);
});

// GET /transactions/:id - Get single transaction
transactionsApp.get("/:id", async (ctx) => {
  const id = assertUuid(ctx.req.param("id"));
  const user = ctx.get("user");
  const { withDb } = ctx.get("deps");

  const data = await withDb(ctx, (db) =>
    db
      .select(getTableColumns(transactions))
      .from(transactions)
      .innerJoin(customers, eq(transactions.customerId, customers.id))
      .where(
        and(
          eq(transactions.id, id),
          eq(transactions.userId, user.id),
          isNull(transactions.deletedAt),
          isNull(customers.deletedAt),
        ),
      )
      .limit(1),
  );

  if (!data[0]) {
    throw transactionNotFound();
  }

  return ctx.json(data[0]);
});

// POST /transactions - Create transaction
transactionsApp.post("/", async (ctx) => {
  const { data: body, error } = await parseBody(
    ctx.req.raw,
    createTransactionSchema,
  );
  if (error) return validationResponse(ctx, error);

  const user = ctx.get("user");
  const { withDb } = ctx.get("deps");

  const { transaction: created, isNew } = await withDb(ctx, async (db) => {
    // Client-supplied id: a replay of an already-accepted write returns the
    // existing owned record instead of inserting a duplicate.
    if (body.id) {
      const [existing] = await db
        .select()
        .from(transactions)
        .where(
          and(eq(transactions.id, body.id), eq(transactions.userId, user.id)),
        )
        .limit(1);

      if (existing) return { transaction: existing, isNew: false };
    }

    const [customer] = await db
      .select({ id: customers.id, bookId: customers.bookId })
      .from(customers)
      .where(
        and(
          eq(customers.id, body.customerId),
          eq(customers.userId, user.id),
          isNull(customers.deletedAt),
        ),
      )
      .limit(1);

    if (!customer) throw new ApiError(404, "Customer not found");

    try {
      const [transaction] = await db
        .insert(transactions)
        .values({
          id: body.id,
          userId: user.id,
          bookId: customer.bookId,
          customerId: body.customerId,
          amount: body.amount,
          type: body.type,
          paymentMethod: body.paymentMethod ?? null,
          note: body.note,
        })
        .returning();

      return { transaction, isNew: true };
    } catch (error) {
      // A concurrent or retried insert with the same client id: return the
      // winning owned row, otherwise hide the other user's record.
      if (body.id && isUniqueViolation(error)) {
        const [owned] = await db
          .select()
          .from(transactions)
          .where(
            and(eq(transactions.id, body.id), eq(transactions.userId, user.id)),
          )
          .limit(1);

        if (owned) return { transaction: owned, isNew: false };
        throw new ApiError(404, "Transaction not found");
      }

      throw error;
    }
  });

  if (isNew) {
    await writeAudit(ctx, {
      actorUserId: user.id,
      action: "transaction.create",
      entityType: "transaction",
      entityId: created.id,
      metadata: {
        customerId: created.customerId,
        type: created.type,
        amount: created.amount,
      },
    });
  }

  return ctx.json(created, 201);
});

// PUT /transactions/:id - Update transaction
transactionsApp.put("/:id", async (ctx) => {
  const id = assertUuid(ctx.req.param("id"));
  const { data: body, error } = await parseBody(
    ctx.req.raw,
    updateTransactionSchema,
  );
  if (error) return validationResponse(ctx, error);

  const user = ctx.get("user");
  const { withDb } = ctx.get("deps");

  const updated = await withDb(ctx, async (db) => {
    const [transaction] = await db
      .update(transactions)
      .set({ ...body, updatedAt: new Date() })
      .where(
        and(
          eq(transactions.id, id),
          eq(transactions.userId, user.id),
          isNull(transactions.deletedAt),
          activeCustomerExists(user.id),
        ),
      )
      .returning();

    return transaction;
  });

  if (!updated) throw transactionNotFound();

  await writeAudit(ctx, {
    actorUserId: user.id,
    action: "transaction.update",
    entityType: "transaction",
    entityId: id,
    metadata: { ...body },
  });

  return ctx.json(updated);
});

// DELETE /transactions/:id - Soft delete
transactionsApp.delete("/:id", async (ctx) => {
  const id = assertUuid(ctx.req.param("id"));
  const user = ctx.get("user");
  const { withDb } = ctx.get("deps");

  const deleted = await withDb(ctx, (db) =>
    db
      .update(transactions)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(
        and(
          eq(transactions.id, id),
          eq(transactions.userId, user.id),
          isNull(transactions.deletedAt),
          activeCustomerExists(user.id),
        ),
      )
      .returning({ id: transactions.id }),
  );

  if (deleted.length === 0) throw transactionNotFound();

  await writeAudit(ctx, {
    actorUserId: user.id,
    action: "transaction.delete",
    entityType: "transaction",
    entityId: id,
  });

  return ctx.json({ success: true });
});

export default transactionsApp;
