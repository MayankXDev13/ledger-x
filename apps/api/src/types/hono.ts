import type { Context } from "hono";
import type { WithDb } from "../db";

export type AuthUser = {
  id: string;
  email: string;
  name?: string | null;
  image?: string | null;
};

export type Bindings = {
  HYPERDRIVE: Hyperdrive;
  // Same database, with Hyperdrive query caching disabled for auth reads.
  HYPERDRIVE_UNCACHED?: Hyperdrive;
  TRUSTED_ORIGINS?: string;
  BETTER_AUTH_SECRET?: string;
  BETTER_AUTH_URL?: string;
  // Browser origin of the web app; used as the default OAuth error target.
  WEB_APP_URL?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  BACKUP_BUCKET?: R2Bucket;
  // Legacy source kept read-only during migration; never used for verification.
  SUPABASE_URL?: string;
  SUPABASE_ANON_KEY?: string;
};

export type VerifyToken = (
  ctx: Context<AppEnv>,
  token: string,
) => Promise<AuthUser | null>;

export type McpAuthResult = {
  userId: string;
  token: string;
  clientId: string;
  scopes: string[];
  expiresAt?: number;
};

export type McpAuthenticator = (
  ctx: Context<AppEnv>,
  handler: (request: Request, auth: McpAuthResult) => Promise<Response>,
) => Promise<Response>;

export type AppDependencies = {
  verifyToken: VerifyToken;
  withDb: WithDb;
  authenticateMcp?: McpAuthenticator;
};

export type Variables = {
  user: AuthUser;
  deps: AppDependencies;
};

export type AppEnv = {
  Bindings: Bindings;
  Variables: Variables;
};
