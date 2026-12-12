import { McpServer } from "@modelcontextprotocol/server";
import { CfWorkerJsonSchemaValidator } from "@modelcontextprotocol/server/validators/cf-worker";
import type { Context } from "hono";
import {
  and,
  count,
  desc,
  eq,
  getTableColumns,
  gte,
  isNull,
  lt,
  lte,
  sql,
} from "drizzle-orm";
import { z } from "zod";
import { customers, transactions } from "../db/schema";
import { writeAudit } from "../lib/audit";
import { ensureDefaultBook } from "../lib/books";
import { isUniqueViolation } from "../lib/errors";
import { isEnabled, readFeatureFlags } from "../lib/feature-flags";
import { agingBuckets, computeReceivables } from "../lib/receivables";
import type { AppEnv } from "../types/hono";
import {
  MAX_AMOUNT_RUPEES,
  MAX_PAGE,
  parseEndDate,
  paymentMethodSchema,
} from "../validators";

const TOP_DEBTORS_LIMIT = 10;

const dateStringSchema = z
  .string()
  .refine((value) => !Number.isNaN(Date.parse(value)), "Invalid date");

function jsonResult(data: unknown) {
  return {
    content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }],
  };
}

function errorResult(message: string) {
  return {
    isError: true,
    content: [{ type: "text" as const, text: message }],
  };
}

function activeCustomerExists(userId: string) {
  return sql`EXISTS (
    SELECT 1 FROM ${customers}
    WHERE ${customers.id} = ${transactions.customerId}
      AND ${customers.userId} = ${userId}
      AND ${customers.deletedAt} IS NULL
  )`;
}

function monthKey(date: Date): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

/**
 * Creates a per-request MCP v2 server bound to the authenticated Ledger-X user.
 * Uses `CfWorkerJsonSchemaValidator` so schema validation runs cleanly inside
 * Cloudflare Workers without `eval` / `new Function`.
 */
export function createLedgerMcpServer(
  ctx: Context<AppEnv>,
  userId: string,
): McpServer {
  const { withDb } = ctx.get("deps");

  const server = new McpServer(
    {
      name: "ledger-x-v2",
      version: "2.0.0",
    },
    {
      jsonSchemaValidator: new CfWorkerJsonSchemaValidator(),
      instructions:
        "Ledger-X digital khata MCP server. All amounts are whole Indian rupees (integers). " +
        "'credit' increases what a customer owes; 'debit' records a payment received from a customer.",
    },
  );

  // ---------------------------------------------------------------------------
  // Books
  // ---------------------------------------------------------------------------

  server.registerTool(
    "get_default_book",
    {
      title: "Get Default Book",
      description:
        "Return the authenticated user's default ledger book, creating one on first use.",
      annotations: {
        readOnlyHint: true,
        idempotentHint: true,
      },
    },
    async () => {
      const book = await withDb(ctx, (db) => ensureDefaultBook(db, userId));
      return jsonResult(book);
    },
  );

  // ---------------------------------------------------------------------------
  // Customers
  // ---------------------------------------------------------------------------

  server.registerTool(
    "list_customers",
    {
      title: "List Customers",
      description:
        "List all active customers in the ledger along with each customer's outstanding balance (in whole rupees) and receivables age in days. Optionally filter by name or phone.",
      inputSchema: z.object({
        search: z
          .string()
          .trim()
          .max(120)
          .optional()
          .describe("Optional case-insensitive filter on customer name or phone"),
      }),
      annotations: {
        readOnlyHint: true,
        idempotentHint: true,
      },
    },
    async ({ search }) => {
      const [customerRows, entryRows] = await withDb(ctx, async (db) => {
        const customerRows = await db
          .select()
          .from(customers)
          .where(
            and(eq(customers.userId, userId), isNull(customers.deletedAt)),
          );

        const entryRows = await db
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
              eq(transactions.userId, userId),
              isNull(transactions.deletedAt),
              isNull(customers.deletedAt),
            ),
          );

        return [customerRows, entryRows] as const;
      });

      const receivables = computeReceivables(entryRows);
      const needle = search?.toLowerCase();

      const data = customerRows
        .filter((c) => {
          if (!needle) return true;
          return (
            c.name.toLowerCase().includes(needle) ||
            c.phone.toLowerCase().includes(needle)
          );
        })
        .map((c) => {
          const r = receivables.get(c.id);
          return {
            ...c,
            outstanding: r?.balance ?? 0,
            ageDays: r?.ageDays ?? null,
          };
        });

      return jsonResult({ customers: data, count: data.length });
    },
  );

  server.registerTool(
    "get_customer",
    {
      title: "Get Customer",
      description:
        "Fetch a single customer by UUID along with their current outstanding balance and receivables age in days.",
      inputSchema: z.object({
        customerId: z.string().uuid("customerId must be a valid UUID"),
      }),
      annotations: {
        readOnlyHint: true,
        idempotentHint: true,
      },
    },
    async ({ customerId }) => {
      const [customer, entryRows] = await withDb(ctx, async (db) => {
        const [customer] = await db
          .select()
          .from(customers)
          .where(
            and(
              eq(customers.id, customerId),
              eq(customers.userId, userId),
              isNull(customers.deletedAt),
            ),
          )
          .limit(1);

        if (!customer) return [undefined, []] as const;

        const entryRows = await db
          .select({
            customerId: transactions.customerId,
            amount: transactions.amount,
            type: transactions.type,
            createdAt: transactions.createdAt,
          })
          .from(transactions)
          .where(
            and(
              eq(transactions.customerId, customerId),
              eq(transactions.userId, userId),
              isNull(transactions.deletedAt),
            ),
          );

        return [customer, entryRows] as const;
      });

      if (!customer) {
        return errorResult("Customer not found");
      }

      const receivable = computeReceivables(entryRows).get(customer.id);
      return jsonResult({
        ...customer,
        outstanding: receivable?.balance ?? 0,
        ageDays: receivable?.ageDays ?? null,
      });
    },
  );

  server.registerTool(
    "create_customer",
    {
      title: "Create Customer",
      description:
        "Create a new customer in the user's default ledger book. Supports optional client-generated UUID for idempotent retries.",
      inputSchema: z.object({
        id: z
          .string()
          .uuid("id must be a valid UUID")
          .optional()
          .describe("Optional client-generated UUID for idempotency"),
        name: z.string().trim().min(1).max(120).describe("Customer full name"),
        phone: z
          .string()
          .trim()
          .min(1)
          .max(32)
          .describe("Customer phone number"),
      }),
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
      },
    },
    async ({ id, name, phone }) => {
      const result = await withDb(ctx, async (db) => {
        if (id) {
          const [existing] = await db
            .select()
            .from(customers)
            .where(and(eq(customers.id, id), eq(customers.userId, userId)))
            .limit(1);

          if (existing) return { customer: existing, isNew: false as const };
        }

        const book = await ensureDefaultBook(db, userId);

        try {
          const [customer] = await db
            .insert(customers)
            .values({
              id,
              userId,
              bookId: book.id,
              name,
              phone,
            })
            .returning();

          return { customer, isNew: true as const };
        } catch (err) {
          if (id && isUniqueViolation(err)) {
            const [owned] = await db
              .select()
              .from(customers)
              .where(and(eq(customers.id, id), eq(customers.userId, userId)))
              .limit(1);

            if (owned) return { customer: owned, isNew: false as const };
            return null;
          }
          throw err;
        }
      });

      if (!result) {
        return errorResult("Customer not found");
      }

      if (result.isNew) {
        await writeAudit(ctx, {
          actorUserId: userId,
          action: "customer.create",
          entityType: "customer",
          entityId: result.customer.id,
          metadata: { source: "mcp" },
        });
      }

      return jsonResult(result.customer);
    },
  );

  server.registerTool(
    "update_customer",
    {
      title: "Update Customer",
      description: "Update an existing customer's name and/or phone number.",
      inputSchema: z.object({
        customerId: z.string().uuid("customerId must be a valid UUID"),
        name: z.string().trim().min(1).max(120).optional(),
        phone: z.string().trim().min(1).max(32).optional(),
      }),
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
      },
    },
    async ({ customerId, name, phone }) => {
      const updates: { name?: string; phone?: string } = {};
      if (name !== undefined) updates.name = name;
      if (phone !== undefined) updates.phone = phone;

      const updated = await withDb(ctx, async (db) => {
        const [customer] = await db
          .update(customers)
          .set({
            ...updates,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(customers.id, customerId),
              eq(customers.userId, userId),
              isNull(customers.deletedAt),
            ),
          )
          .returning();

        return customer;
      });

      if (!updated) {
        return errorResult("Customer not found");
      }

      await writeAudit(ctx, {
        actorUserId: userId,
        action: "customer.update",
        entityType: "customer",
        entityId: customerId,
        metadata: { ...updates, source: "mcp" },
      });

      return jsonResult(updated);
    },
  );

  server.registerTool(
    "delete_customer",
    {
      title: "Delete Customer",
      description:
        "Soft-delete a customer and cascade soft-delete to all of their transactions.",
      inputSchema: z.object({
        customerId: z.string().uuid("customerId must be a valid UUID"),
      }),
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: false,
      },
    },
    async ({ customerId }) => {
      const deleted = await withDb(ctx, (db) =>
        db.transaction(async (tx) => {
          const now = new Date();
          const rows = await tx
            .update(customers)
            .set({ deletedAt: now, updatedAt: now })
            .where(
              and(
                eq(customers.id, customerId),
                eq(customers.userId, userId),
                isNull(customers.deletedAt),
              ),
            )
            .returning({ id: customers.id });

          if (rows.length === 0) return rows;

          await tx
            .update(transactions)
            .set({ deletedAt: now, updatedAt: now })
            .where(
              and(
                eq(transactions.customerId, customerId),
                eq(transactions.userId, userId),
                isNull(transactions.deletedAt),
              ),
            );

          return rows;
        }),
      );

      if (deleted.length === 0) {
        return errorResult("Customer not found");
      }

      await writeAudit(ctx, {
        actorUserId: userId,
        action: "customer.delete",
        entityType: "customer",
        entityId: customerId,
        metadata: { source: "mcp" },
      });

      return jsonResult({ success: true, customerId });
    },
  );

  // ---------------------------------------------------------------------------
  // Transactions
  // ---------------------------------------------------------------------------

  server.registerTool(
    "list_customer_transactions",
    {
      title: "List Customer Transactions",
      description:
        "List paginated transactions for a customer (newest first) with cumulative running balances and aggregate totals.",
      inputSchema: z.object({
        customerId: z.string().uuid("customerId must be a valid UUID"),
        page: z.number().int().min(1).max(MAX_PAGE).default(1),
        pageSize: z.number().int().min(1).max(100).default(20),
        start: dateStringSchema
          .optional()
          .describe("Optional ISO/YYYY-MM-DD start date (inclusive)"),
        end: dateStringSchema
          .optional()
          .describe("Optional ISO/YYYY-MM-DD end date (inclusive)"),
      }),
      annotations: {
        readOnlyHint: true,
        idempotentHint: true,
      },
    },
    async ({ customerId, page, pageSize, start, end }) => {
      if (
        start &&
        end &&
        new Date(start).getTime() > parseEndDate(end).getTime()
      ) {
        return errorResult("start must not be after end");
      }

      const offset = (page - 1) * pageSize;
      const signedAmount = sql<number>`CASE WHEN ${transactions.type} = 'credit' THEN ${transactions.amount} ELSE -${transactions.amount} END`;

      const result = await withDb(ctx, (db) =>
        db.transaction(async (tx) => {
          const baseFilters = [
            eq(transactions.customerId, customerId),
            eq(transactions.userId, userId),
            isNull(transactions.deletedAt),
            isNull(customers.deletedAt),
          ];
          const filters = [...baseFilters];

          if (start) {
            filters.push(gte(transactions.createdAt, new Date(start)));
          }
          if (end) {
            filters.push(lte(transactions.createdAt, parseEndDate(end)));
          }

          const [
            rows,
            [{ total }],
            [{ totalCredit, totalDebit }],
            [{ totalAmount }],
            openingRows,
          ] = await Promise.all([
            tx
              .select({
                ...getTableColumns(transactions),
                runningBalance: sql<number>`SUM(${signedAmount}) OVER (ORDER BY ${transactions.createdAt} ASC, ${transactions.id} ASC)`,
              })
              .from(transactions)
              .innerJoin(customers, eq(transactions.customerId, customers.id))
              .where(and(...filters))
              .orderBy(desc(transactions.createdAt), desc(transactions.id))
              .limit(pageSize)
              .offset(offset),

            tx
              .select({ total: count() })
              .from(transactions)
              .innerJoin(customers, eq(transactions.customerId, customers.id))
              .where(and(...filters)),

            tx
              .select({
                totalCredit: sql<number>`COALESCE(SUM(CASE WHEN ${transactions.type} = 'credit' THEN ${transactions.amount} ELSE 0 END), 0)`,
                totalDebit: sql<number>`COALESCE(SUM(CASE WHEN ${transactions.type} = 'debit' THEN ${transactions.amount} ELSE 0 END), 0)`,
              })
              .from(transactions)
              .innerJoin(customers, eq(transactions.customerId, customers.id))
              .where(and(...filters)),

            tx
              .select({
                totalAmount: sql<number>`COALESCE(SUM(${transactions.amount}), 0)`,
              })
              .from(transactions)
              .innerJoin(customers, eq(transactions.customerId, customers.id))
              .where(and(...filters)),

            start
              ? tx
                  .select({
                    openingBalance: sql<number>`COALESCE(SUM(${signedAmount}), 0)`,
                  })
                  .from(transactions)
                  .innerJoin(
                    customers,
                    eq(transactions.customerId, customers.id),
                  )
                  .where(
                    and(
                      ...baseFilters,
                      lt(transactions.createdAt, new Date(start)),
                    ),
                  )
              : Promise.resolve([{ openingBalance: 0 }]),
          ]);

          const toNumber = (value: unknown) => Number(value ?? 0);
          const openingBalance = toNumber(openingRows[0]?.openingBalance);

          return {
            data: rows.map((row) => ({
              ...row,
              runningBalance: openingBalance + toNumber(row.runningBalance),
            })),
            page,
            pageSize,
            total,
            totalCredit: toNumber(totalCredit),
            totalDebit: toNumber(totalDebit),
            totalAmount: toNumber(totalAmount),
            start: start ?? null,
            end: end ?? null,
          };
        }),
      );

      return jsonResult(result);
    },
  );

  server.registerTool(
    "create_transaction",
    {
      title: "Create Transaction",
      description:
        "Record a credit (goods/money given on credit) or debit (payment received) transaction for a customer. Amount must be a positive whole number of rupees.",
      inputSchema: z.object({
        id: z
          .string()
          .uuid("id must be a valid UUID")
          .optional()
          .describe("Optional client-generated UUID for idempotency"),
        customerId: z.string().uuid("customerId must be a valid UUID"),
        amount: z
          .number()
          .int("amount must be a whole number of rupees")
          .positive("amount must be a positive number of rupees")
          .max(MAX_AMOUNT_RUPEES),
        type: z
          .enum(["credit", "debit"])
          .describe("'credit' increases amount owed; 'debit' records a payment"),
        paymentMethod: paymentMethodSchema
          .nullish()
          .describe("Optional payment method (cash, upi, other)"),
        note: z.string().max(500).optional(),
      }),
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
      },
    },
    async ({ id, customerId, amount, type, paymentMethod, note }) => {
      const result = await withDb(ctx, async (db) => {
        if (id) {
          const [existing] = await db
            .select()
            .from(transactions)
            .where(
              and(eq(transactions.id, id), eq(transactions.userId, userId)),
            )
            .limit(1);

          if (existing) return { transaction: existing, isNew: false as const };
        }

        const [customer] = await db
          .select({ id: customers.id, bookId: customers.bookId })
          .from(customers)
          .where(
            and(
              eq(customers.id, customerId),
              eq(customers.userId, userId),
              isNull(customers.deletedAt),
            ),
          )
          .limit(1);

        if (!customer) return { notFound: "Customer not found" as const };

        try {
          const [transaction] = await db
            .insert(transactions)
            .values({
              id,
              userId,
              bookId: customer.bookId,
              customerId,
              amount,
              type,
              paymentMethod: paymentMethod ?? null,
              note,
            })
            .returning();

          return { transaction, isNew: true as const };
        } catch (err) {
          if (id && isUniqueViolation(err)) {
            const [owned] = await db
              .select()
              .from(transactions)
              .where(
                and(eq(transactions.id, id), eq(transactions.userId, userId)),
              )
              .limit(1);

            if (owned) return { transaction: owned, isNew: false as const };
            return { notFound: "Transaction not found" as const };
          }
          throw err;
        }
      });

      if ("notFound" in result) {
        return errorResult(result.notFound ?? "Not found");
      }

      if (result.isNew) {
        await writeAudit(ctx, {
          actorUserId: userId,
          action: "transaction.create",
          entityType: "transaction",
          entityId: result.transaction.id,
          metadata: {
            customerId: result.transaction.customerId,
            type: result.transaction.type,
            amount: result.transaction.amount,
            source: "mcp",
          },
        });
      }

      return jsonResult(result.transaction);
    },
  );

  server.registerTool(
    "update_transaction",
    {
      title: "Update Transaction",
      description:
        "Update an existing transaction's amount, type, payment method, or note.",
      inputSchema: z.object({
        transactionId: z.string().uuid("transactionId must be a valid UUID"),
        amount: z
          .number()
          .int("amount must be a whole number of rupees")
          .positive("amount must be a positive number of rupees")
          .max(MAX_AMOUNT_RUPEES)
          .optional(),
        type: z.enum(["credit", "debit"]).optional(),
        paymentMethod: paymentMethodSchema.nullish(),
        note: z.string().max(500).optional(),
      }),
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
      },
    },
    async ({ transactionId, amount, type, paymentMethod, note }) => {
      const updates: Record<string, unknown> = {};
      if (amount !== undefined) updates.amount = amount;
      if (type !== undefined) updates.type = type;
      if (paymentMethod !== undefined) updates.paymentMethod = paymentMethod;
      if (note !== undefined) updates.note = note;

      const updated = await withDb(ctx, async (db) => {
        const [transaction] = await db
          .update(transactions)
          .set({ ...updates, updatedAt: new Date() })
          .where(
            and(
              eq(transactions.id, transactionId),
              eq(transactions.userId, userId),
              isNull(transactions.deletedAt),
              activeCustomerExists(userId),
            ),
          )
          .returning();

        return transaction;
      });

      if (!updated) {
        return errorResult("Transaction not found");
      }

      await writeAudit(ctx, {
        actorUserId: userId,
        action: "transaction.update",
        entityType: "transaction",
        entityId: transactionId,
        metadata: { ...updates, source: "mcp" },
      });

      return jsonResult(updated);
    },
  );

  server.registerTool(
    "delete_transaction",
    {
      title: "Delete Transaction",
      description: "Soft-delete a single transaction by UUID.",
      inputSchema: z.object({
        transactionId: z.string().uuid("transactionId must be a valid UUID"),
      }),
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: false,
      },
    },
    async ({ transactionId }) => {
      const deleted = await withDb(ctx, (db) =>
        db
          .update(transactions)
          .set({ deletedAt: new Date(), updatedAt: new Date() })
          .where(
            and(
              eq(transactions.id, transactionId),
              eq(transactions.userId, userId),
              isNull(transactions.deletedAt),
              activeCustomerExists(userId),
            ),
          )
          .returning({ id: transactions.id }),
      );

      if (deleted.length === 0) {
        return errorResult("Transaction not found");
      }

      await writeAudit(ctx, {
        actorUserId: userId,
        action: "transaction.delete",
        entityType: "transaction",
        entityId: transactionId,
        metadata: { source: "mcp" },
      });

      return jsonResult({ success: true, transactionId });
    },
  );

  // ---------------------------------------------------------------------------
  // Dashboard, Statements & Collection
  // ---------------------------------------------------------------------------

  server.registerTool(
    "get_dashboard_metrics",
    {
      title: "Get Dashboard Metrics",
      description:
        "Get high-level ledger metrics (totalBalance, totalCustomers, monthlyNet) and the 5 most recent transactions.",
      annotations: {
        readOnlyHint: true,
        idempotentHint: true,
      },
    },
    async () => {
      const result = await withDb(ctx, async (db) => {
        const startOfMonth = new Date();
        startOfMonth.setDate(1);
        startOfMonth.setHours(0, 0, 0, 0);

        const [customerResult, balanceResult, monthlyResult, recentRows] =
          await Promise.all([
            db
              .select({ count: sql<number>`count(*)` })
              .from(customers)
              .where(
                and(eq(customers.userId, userId), isNull(customers.deletedAt)),
              ),

            db
              .select({
                totalCredit: sql<number>`coalesce(sum(case when ${transactions.type} = 'credit' then ${transactions.amount} else 0 end), 0)`,
                totalDebit: sql<number>`coalesce(sum(case when ${transactions.type} = 'debit' then ${transactions.amount} else 0 end), 0)`,
              })
              .from(transactions)
              .innerJoin(customers, eq(transactions.customerId, customers.id))
              .where(
                and(
                  eq(transactions.userId, userId),
                  isNull(transactions.deletedAt),
                  isNull(customers.deletedAt),
                ),
              ),

            db
              .select({
                monthCredit: sql<number>`coalesce(sum(case when ${transactions.type} = 'credit' then ${transactions.amount} else 0 end), 0)`,
                monthDebit: sql<number>`coalesce(sum(case when ${transactions.type} = 'debit' then ${transactions.amount} else 0 end), 0)`,
              })
              .from(transactions)
              .innerJoin(customers, eq(transactions.customerId, customers.id))
              .where(
                and(
                  eq(transactions.userId, userId),
                  isNull(transactions.deletedAt),
                  isNull(customers.deletedAt),
                  gte(transactions.createdAt, startOfMonth),
                ),
              ),

            db
              .select(getTableColumns(transactions))
              .from(transactions)
              .innerJoin(customers, eq(transactions.customerId, customers.id))
              .where(
                and(
                  eq(transactions.userId, userId),
                  isNull(transactions.deletedAt),
                  isNull(customers.deletedAt),
                ),
              )
              .orderBy(desc(transactions.createdAt))
              .limit(5),
          ]);

        const totalCustomers = Number(customerResult[0]?.count ?? 0);
        const totalBalance =
          Number(balanceResult[0]?.totalCredit ?? 0) -
          Number(balanceResult[0]?.totalDebit ?? 0);
        const monthlyNet =
          Number(monthlyResult[0]?.monthCredit ?? 0) -
          Number(monthlyResult[0]?.monthDebit ?? 0);

        return {
          totalBalance,
          totalCustomers,
          monthlyNet,
          recentTransactions: recentRows,
        };
      });

      return jsonResult(result);
    },
  );

  server.registerTool(
    "get_dashboard_analytics",
    {
      title: "Get Dashboard Analytics",
      description:
        "Get 12-month UTC credit/debit trend, top 10 debtors, receivables aging buckets, and total receivables.",
      annotations: {
        readOnlyHint: true,
        idempotentHint: true,
      },
    },
    async () => {
      const [customerRows, entries] = await withDb(ctx, async (db) => {
        const customerRows = await db
          .select({ id: customers.id, name: customers.name })
          .from(customers)
          .where(
            and(eq(customers.userId, userId), isNull(customers.deletedAt)),
          );

        const entries = await db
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
              eq(transactions.userId, userId),
              isNull(transactions.deletedAt),
              isNull(customers.deletedAt),
            ),
          );

        return [customerRows, entries] as const;
      });

      const names = new Map(customerRows.map((row) => [row.id, row.name]));
      const activeEntries = entries.filter((entry) =>
        names.has(entry.customerId),
      );

      const now = new Date();
      const keys: string[] = [];
      for (let offset = 11; offset >= 0; offset -= 1) {
        keys.push(
          monthKey(
            new Date(
              Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - offset, 1),
            ),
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

      const receivables = computeReceivables(activeEntries);
      const topDebtors = [...receivables.values()]
        .filter((receivable) => receivable.balance > 0)
        .sort((a, b) => b.balance - a.balance)
        .slice(0, TOP_DEBTORS_LIMIT)
        .map((receivable) => ({
          customerId: receivable.customerId,
          name: names.get(receivable.customerId) ?? "Unknown customer",
          outstanding: receivable.balance,
          ageDays: receivable.ageDays,
        }));

      const aging = agingBuckets(receivables.values());
      const totalReceivables = [...receivables.values()]
        .filter((receivable) => receivable.balance > 0)
        .reduce((sum, receivable) => sum + receivable.balance, 0);

      return jsonResult({ trend, topDebtors, aging, totalReceivables });
    },
  );

  server.registerTool(
    "get_customer_statement",
    {
      title: "Get Customer Statement",
      description:
        "Compute a customer's account statement for an optional date range, including opening balance, closing balance, total credit/debit, and chronological entries with running balance.",
      inputSchema: z.object({
        customerId: z.string().uuid("customerId must be a valid UUID"),
        start: dateStringSchema.optional(),
        end: dateStringSchema.optional(),
      }),
      annotations: {
        readOnlyHint: true,
        idempotentHint: true,
      },
    },
    async ({ customerId, start, end }) => {
      if (
        start &&
        end &&
        new Date(start).getTime() > parseEndDate(end).getTime()
      ) {
        return errorResult("start must not be after end");
      }

      const statement = await withDb(ctx, async (db) => {
        const [customer] = await db
          .select({
            id: customers.id,
            name: customers.name,
            phone: customers.phone,
          })
          .from(customers)
          .where(
            and(
              eq(customers.id, customerId),
              eq(customers.userId, userId),
              isNull(customers.deletedAt),
            ),
          )
          .limit(1);

        if (!customer) return null;

        const rows = await db
          .select()
          .from(transactions)
          .where(
            and(
              eq(transactions.customerId, customerId),
              eq(transactions.userId, userId),
              isNull(transactions.deletedAt),
            ),
          )
          .orderBy(transactions.createdAt);

        const ordered = [...rows].sort((a, b) => {
          const byDate = a.createdAt.getTime() - b.createdAt.getTime();
          return byDate !== 0 ? byDate : a.id.localeCompare(b.id);
        });

        const startDate = start ? new Date(start) : null;
        const endDate = end ? parseEndDate(end) : null;

        let openingBalance = 0;
        let closingBalance = 0;
        let totalCredit = 0;
        let totalDebit = 0;
        const entries: {
          id: string;
          date: Date;
          type: "credit" | "debit";
          amount: number;
          paymentMethod: string | null;
          note: string | null;
          runningBalance: number;
        }[] = [];

        for (const row of ordered) {
          const signed = row.type === "credit" ? row.amount : -row.amount;

          if (startDate && row.createdAt < startDate) {
            openingBalance += signed;
            continue;
          }
          if (endDate && row.createdAt > endDate) continue;

          closingBalance += signed;
          if (row.type === "credit") totalCredit += row.amount;
          else totalDebit += row.amount;

          entries.push({
            id: row.id,
            date: row.createdAt,
            type: row.type,
            amount: row.amount,
            paymentMethod: row.paymentMethod ?? null,
            note: row.note ?? null,
            runningBalance: openingBalance + closingBalance,
          });
        }

        return {
          customer,
          start: start ?? null,
          end: end ?? null,
          openingBalance,
          closingBalance: openingBalance + closingBalance,
          totalCredit,
          totalDebit,
          entries,
        };
      });

      if (!statement) {
        return errorResult("Customer not found");
      }

      return jsonResult(statement);
    },
  );

  server.registerTool(
    "get_collection_list",
    {
      title: "Get Collection List",
      description:
        "List customers with a positive outstanding balance (receivables) sorted by amount or oldest unpaid credit age.",
      inputSchema: z.object({
        sort: z.enum(["amount", "age"]).default("amount"),
      }),
      annotations: {
        readOnlyHint: true,
        idempotentHint: true,
      },
    },
    async ({ sort }) => {
      const flags = await withDb(ctx, (db) => readFeatureFlags(db));
      if (!isEnabled(flags, "collection")) {
        return errorResult("Collection is not available");
      }

      const [customerRows, entryRows] = await withDb(ctx, async (db) => {
        const customerRows = await db
          .select({
            id: customers.id,
            name: customers.name,
            phone: customers.phone,
          })
          .from(customers)
          .where(
            and(eq(customers.userId, userId), isNull(customers.deletedAt)),
          );

        const entryRows = await db
          .select({
            customerId: transactions.customerId,
            amount: transactions.amount,
            type: transactions.type,
            createdAt: transactions.createdAt,
          })
          .from(transactions)
          .where(
            and(eq(transactions.userId, userId), isNull(transactions.deletedAt)),
          );

        return [customerRows, entryRows] as const;
      });

      const receivables = computeReceivables(entryRows);
      const data = customerRows
        .map((customer) => {
          const receivable = receivables.get(customer.id);
          return {
            customerId: customer.id,
            name: customer.name,
            phone: customer.phone,
            outstanding: receivable?.balance ?? 0,
            oldestUnpaidCreditAt: receivable?.oldestUnpaidCreditAt ?? null,
            ageDays: receivable?.ageDays ?? null,
          };
        })
        .filter((row) => row.outstanding > 0);

      if (sort === "age") {
        data.sort((a, b) => (b.ageDays ?? 0) - (a.ageDays ?? 0));
      } else {
        data.sort((a, b) => b.outstanding - a.outstanding);
      }

      const totalReceivables = data.reduce(
        (sum, row) => sum + row.outstanding,
        0,
      );

      return jsonResult({ data, totalReceivables, sort });
    },
  );

  return server;
}
