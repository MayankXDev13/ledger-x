import { betterAuth } from "better-auth";
import { expo } from "@better-auth/expo";
import { mcp } from "@better-auth/mcp";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { bearer, jwt } from "better-auth/plugins";
import { drizzle } from "drizzle-orm/node-postgres";
import { Client as PgClient } from "pg";
import * as schema from "../db/schema";
import { auditLogs } from "../db/schema";
import type { Bindings } from "../types/hono";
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

  const client = new PgClient({
    connectionString: env.HYPERDRIVE.connectionString,
  });
  let connected = false;
  const originalQuery = client.query.bind(client);
  client.query = ((...args: Parameters<typeof client.query>) => {
    if (!connected) {
      return Promise.reject(new Error("Database client is not connected"));
    }
    return originalQuery(...args);
  }) as typeof client.query;
  const db = drizzle(client, { schema });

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

  const auth = betterAuth({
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
      jwt(),
      mcp({
        loginPage: "/oauth/login",
        consentPage: "/oauth/consent",
        resource: mcpResource,
        scopes: [...MCP_SCOPES],
        allowDynamicClientRegistration: true,
        allowUnauthenticatedClientRegistration: true,
        resourceSeedScope: "process",
      }),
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

  return {
    auth,
    async release() {
      connected = false;
      await client.end().catch(() => undefined);
    },
    async connect() {
      await client.connect();
      connected = true;
    },
  };
}

export type AuthInstance = ReturnType<typeof getAuth>["auth"];
