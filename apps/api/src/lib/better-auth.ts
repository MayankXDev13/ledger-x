import { betterAuth } from "better-auth";
import { expo } from "@better-auth/expo";
import { mcp } from "@better-auth/mcp";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { bearer, jwt } from "better-auth/plugins";
import { drizzle } from "drizzle-orm/node-postgres";
import { Client as PgClient } from "pg";
import type { Context } from "hono";
import type { Db } from "../db";
import * as schema from "../db/schema";
import { auditLogs } from "../db/schema";
import type { AppEnv, Bindings } from "../types/hono";
import { browserLoginURL, trustedOrigins } from "./auth-redirects";

export const MCP_SCOPES = [
  "openid",
  "profile",
  "email",
  "offline_access",
  "ledger:read",
  "ledger:write",
] as const;

export function authBaseURL(env: Bindings): string {
  return (env.BETTER_AUTH_URL || "http://localhost:8787").replace(/\/+$/, "");
}

export function mcpResourceURL(env: Bindings): string {
  return `${authBaseURL(env)}/mcp`;
}

function authHyperdrive(env: Bindings) {
  return env.HYPERDRIVE_UNCACHED ?? env.HYPERDRIVE;
}

/**
 * Per-request Better Auth factory. The instance cannot live at module scope:
 * Workers have no `process.env` secrets there and every database connection
 * must be scoped to the request's Hyperdrive binding (see `createWithDb`).
 *
 * Google is the sole sign-in method. First sign-in with a verified Google
 * email matching an existing `user` row links to that same `user.id`
 * (implicit linking over `trustedProviders`), so the one migrated password
 * user keeps their data. `emailAndPassword` is disabled entirely.
 */
export function getAuth(env: Bindings) {
  const client = new PgClient({
    connectionString: authHyperdrive(env)?.connectionString,
  });
  const auth = createAuth(env, drizzle(client, { schema }), "session");
  return {
    auth,
    release: () => client.end().catch(() => undefined),
    connect: () => client.connect(),
  };
}

// Registration checks for a resource link before inserting it. Authorization
// must see the new link immediately, even when ledger reads use a cache.
export function withMcpAuth(
  ctx: Context<AppEnv>,
  run: (auth: AuthInstance) => Promise<Response>,
) {
  return ctx.get("deps").withDb(
    ctx,
    (db) => run(createAuth(ctx.env, db, "mcp")),
    authHyperdrive(ctx.env),
  );
}

// Only OAuth and MCP requests need provider tables and resource seeding.
// Existing session lookups and Google sign-in keep their original plugins.
export function createAuth(env: Bindings, db: Db, mode: "session" | "mcp") {
  const missing = [
    ["GOOGLE_CLIENT_ID", env.GOOGLE_CLIENT_ID],
    ["GOOGLE_CLIENT_SECRET", env.GOOGLE_CLIENT_SECRET],
    ["BETTER_AUTH_SECRET", env.BETTER_AUTH_SECRET],
  ]
    .filter(([, value]) => !value)
    .map(([name]) => name);

  if (missing.length > 0) {
    throw new Error(
      `Auth is not configured: missing ${missing.join(", ")}. ` +
        `Set them as Worker secrets/vars (see docs/auth-migration.md).`,
    );
  }

  // Audit writes must never break authentication.
  async function audit(entry: {
    actorUserId?: string | null;
    action: string;
    entityType: string;
    entityId?: string | null;
  }) {
    try {
      await db.insert(auditLogs).values({
        actorUserId: entry.actorUserId ?? null,
        action: entry.action,
        entityType: entry.entityType,
        entityId: entry.entityId ?? null,
      });
    } catch {
      // ignore
    }
  }

  const baseURL = authBaseURL(env);
  const mcpResource = mcpResourceURL(env);

  return betterAuth({
    baseURL,
    secret: env.BETTER_AUTH_SECRET,
    // Failed OAuth callbacks must land on a page we own, never Better Auth's
    // standalone default error page at `${baseURL}/error`.
    onAPIError: { errorURL: browserLoginURL(env) },
    database: drizzleAdapter(db, { provider: "pg", schema }),
    emailAndPassword: { enabled: false },
    socialProviders: {
      google: {
        clientId: env.GOOGLE_CLIENT_ID!,
        clientSecret: env.GOOGLE_CLIENT_SECRET!,
        overrideUserInfo: true,
      },
    },
    account: {
      accountLinking: {
        enabled: true,
        trustedProviders: ["google"],
        updateUserInfoOnLink: true,
      },
    },
    session: { expiresIn: 60 * 60 * 24 * 7, updateAge: 60 * 60 * 24 },
    plugins: [
      expo(),
      bearer(),
      ...(mode === "mcp"
        ? [
            jwt({ disableSettingJwtHeader: true }),
            mcp({
              loginPage: "/oauth/login",
              consentPage: "/oauth/consent",
              resource: mcpResource,
              scopes: [...MCP_SCOPES],
              allowDynamicClientRegistration: true,
              clientRegistrationDefaultApplicationType: "infer",
              allowUnauthenticatedClientRegistration: true,
              resourceSeedScope: "process",
            }),
          ]
        : []),
    ],
    databaseHooks: {
      user: {
        create: {
          after: async (user) => {
            await audit({
              actorUserId: user.id,
              action: "auth.signup",
              entityType: "user",
              entityId: user.id,
            });
          },
        },
      },
      session: {
        create: {
          after: async (session) => {
            await audit({
              actorUserId: session.userId,
              action: "auth.login",
              entityType: "session",
              entityId: session.id,
            });
          },
        },
        delete: {
          after: async (session) => {
            await audit({
              actorUserId: session.userId,
              action: "auth.logout",
              entityType: "session",
              entityId: session.id,
            });
          },
        },
      },
    },
    trustedOrigins: trustedOrigins(env),
  });
}
export type AuthInstance = ReturnType<typeof getAuth>["auth"];
