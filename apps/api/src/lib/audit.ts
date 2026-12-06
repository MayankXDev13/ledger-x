import { auditLogs } from "../db/schema";
import type { AppEnv } from "../types/hono";
import type { Context } from "hono";

export type AuditAction =
  | "auth.signup"
  | "auth.login"
  | "auth.login_failed"
  | "auth.logout"
  | "auth.password_reset_request"
  | "auth.password_reset"
  | "customer.create"
  | "customer.update"
  | "customer.delete"
  | "transaction.create"
  | "transaction.update"
  | "transaction.delete"
  | "account.export"
  | "account.delete"
  | "account.delete_failed"
  | "sample.create"
  | "sample.delete";

export async function writeAudit(
  ctx: Context<AppEnv>,
  entry: {
    actorUserId?: string | null;
    action: AuditAction | string;
    entityType: string;
    entityId?: string | null;
    metadata?: Record<string, unknown>;
  }
) {
  try {
    const { withDb } = ctx.get("deps");
    await withDb(ctx, (db) =>
      db.insert(auditLogs).values({
        actorUserId: entry.actorUserId ?? null,
        action: entry.action,
        entityType: entry.entityType,
        entityId: entry.entityId ?? null,
        metadata: entry.metadata ?? null,
        ipAddress:
          ctx.req.header("cf-connecting-ip") ??
          ctx.req.header("x-forwarded-for")?.split(",")[0]?.trim() ??
          null,
        userAgent: ctx.req.header("user-agent") ?? null,
      })
    );
  } catch {
    // Audit writes must never break the main request.
  }
}
