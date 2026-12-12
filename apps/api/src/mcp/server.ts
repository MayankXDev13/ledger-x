import { McpServer } from "@modelcontextprotocol/server";
import { CfWorkerJsonSchemaValidator } from "@modelcontextprotocol/server/validators/cf-worker";
import type { Context } from "hono";
import { and, desc, eq, getTableColumns, gte, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { books, customers, transactions } from "../db/schema";
import { writeAudit } from "../lib/audit";
import { ensureDefaultBook } from "../lib/books";
import { customerLedger } from "../lib/customer-ledger";
import { ApiError, isUniqueViolation } from "../lib/errors";
import { isEnabled, readFeatureFlags } from "../lib/feature-flags";
import { computeReceivables, readReceivables } from "../lib/receivables";
import type { AppEnv } from "../types/hono";
import {
  createCustomerSchema,
  updateCustomerSchema,
  createTransactionSchema,
  updateTransactionSchema,
  uuidSchema,
  MAX_PAGE,
  parseEndDate,
} from "../validators";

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

/**
 * Creates a per-request MCP v2 server bound to the authenticated Ledger-X user.
 * Uses `CfWorkerJsonSchemaValidator` so schema validation runs cleanly inside
 * Cloudflare Workers without `eval` / `new Function`.
 */
export function createLedgerMcpServer(
  ctx: Context<AppEnv>,
  userId: string,
  scopes: readonly string[],
): McpServer {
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

  // Per-request registration protects both tools/list and direct tools/call.
  const canRead = scopes.includes("ledger:read");
  if (canRead) registerReadTools(server, ctx, userId);
  if (scopes.includes("ledger:write"))
    registerWriteTools(server, ctx, userId, canRead);
  return server;
}

function registerReadTools(
  server: McpServer,
  ctx: Context<AppEnv>,
  userId: string,
) {
  const { withDb } = ctx.get("deps");

  server.registerTool(
    "get_default_book",
    {
      title: "Get Default Book",
      description:
        "Return the authenticated user's default ledger book, or null before first use.",
      annotations: {
        readOnlyHint: true,
        idempotentHint: true,
      },
    },
    async () => {
      const [book] = await withDb(ctx, (db) =>
        db
          .select()
          .from(books)
          .where(and(eq(books.userId, userId), eq(books.isDefault, true)))
          .limit(1),
      );
      return jsonResult(book ?? null);
    },
  );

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
          .describe(
            "Optional case-insensitive filter on customer name or phone",
          ),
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

      const result = await withDb(ctx, (db) =>
        customerLedger(db, userId, customerId).history({
          page,
          pageSize,
          start,
          end,
        }),
      );
      return jsonResult(result);
    },
  );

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
        startOfMonth.setUTCDate(1);
        startOfMonth.setUTCHours(0, 0, 0, 0);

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
      const ledger = await withDb(ctx, (db) => readReceivables(db, userId));
      return jsonResult(ledger.analytics());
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

      try {
        const statement = await withDb(ctx, (db) =>
          customerLedger(db, userId, customerId).statement({ start, end }),
        );
        return jsonResult(statement);
      } catch (error) {
        if (error instanceof ApiError) return errorResult(error.message);
        throw error;
      }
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

      const ledger = await withDb(ctx, (db) => readReceivables(db, userId));
      return jsonResult(ledger.collection(sort));
    },
  );
}

function registerWriteTools(
  server: McpServer,
  ctx: Context<AppEnv>,
  userId: string,
  canRead: boolean,
) {
  // Replays and partial updates can return existing private fields.
  const writeResult = (row: { id: string }) =>
    jsonResult(canRead ? row : { success: true, id: row.id });
  const { withDb } = ctx.get("deps");

  server.registerTool(
    "create_customer",
    {
      title: "Create Customer",
      description:
        "Create a new customer in the user's default ledger book. Supports optional client-generated UUID for idempotent retries.",
      inputSchema: createCustomerSchema,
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

      return writeResult(result.customer);
    },
  );

  server.registerTool(
    "update_customer",
    {
      title: "Update Customer",
      description: "Update an existing customer's name and/or phone number.",
      inputSchema: updateCustomerSchema.extend({ customerId: uuidSchema }),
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

      return writeResult(updated);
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

  server.registerTool(
    "create_transaction",
    {
      title: "Create Transaction",
      description:
        "Record a credit (goods/money given on credit) or debit (payment received) transaction for a customer. Amount must be a positive whole number of rupees.",
      inputSchema: createTransactionSchema,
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

      return writeResult(result.transaction);
    },
  );

  server.registerTool(
    "update_transaction",
    {
      title: "Update Transaction",
      description:
        "Update an existing transaction's amount, type, payment method, or note.",
      inputSchema: updateTransactionSchema.extend({
        transactionId: uuidSchema,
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

      return writeResult(updated);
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
}
