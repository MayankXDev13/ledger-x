import { Hono, type MiddlewareHandler } from "hono";
import { cors } from "hono/cors";
import { authMiddleware } from "./middleware/authmiddleware";
import authApp from "./routes/auth";
import customersApp from "./routes/customers";
import transactionsApp from "./routes/transactions";
import dashboardApp from "./routes/dashboard";
import auditLogsApp from "./routes/audit-logs";
import booksApp from "./routes/books";
import exportsApp from "./routes/exports";
import accountApp from "./routes/account";
import statementsApp from "./routes/statements";
import settingsApp from "./routes/settings";
import collectionApp from "./routes/collection";
import featureFlagsApp from "./routes/feature-flags";
import sampleDataApp from "./routes/sample-data";
import mcpApp from "./routes/mcp";
import oauthUiApp from "./routes/oauth-ui";
import { authBaseURL, createAuth, getAuth } from "./lib/better-auth";
import {
  resolveErrorCallbackURL,
  trustedOrigins,
} from "./lib/auth-redirects";
import { withDb as defaultWithDb } from "./db";
import { verifyToken as defaultVerifyToken } from "./lib/auth";
import { ApiError } from "./lib/errors";
import type { AppDependencies, AppEnv, Bindings } from "./types/hono";

export function createApp(overrides: Partial<AppDependencies> = {}) {
  const deps: AppDependencies = {
    verifyToken: overrides.verifyToken ?? defaultVerifyToken,
    withDb: overrides.withDb ?? defaultWithDb,
    authenticateMcp: overrides.authenticateMcp,
  };

  const app = new Hono<AppEnv>();

  app.use("*", async (ctx, next) => {
    ctx.set("deps", deps);
    await next();
  });

  app.use(
    "*",
    cors({
      origin: (origin, ctx) => {
        if (!origin) return undefined;

        const allowed = trustedOrigins(ctx.env as Bindings);
        return allowed.includes(origin) ? origin : undefined;
      },
      allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
      allowHeaders: [
        "Content-Type",
        "Authorization",
        "MCP-Protocol-Version",
        "Mcp-Session-Id",
        "DPoP",
      ],
      exposeHeaders: [
        "set-auth-token",
        "Content-Disposition",
        "WWW-Authenticate",
        "MCP-Protocol-Version",
        "Mcp-Session-Id",
      ],
      credentials: true,
    }),
  );

  app.use("/customers/*", authMiddleware);
  app.use("/transactions/*", authMiddleware);
  app.use("/dashboard/*", authMiddleware);
  app.use("/auth/me", authMiddleware);
  app.use("/auth/logout", authMiddleware);
  app.use("/audit-logs/*", authMiddleware);
  app.use("/books/*", authMiddleware);
  app.use("/exports/*", authMiddleware);
  app.use("/account/*", authMiddleware);
  app.use("/statements/*", authMiddleware);
  app.use("/settings/*", authMiddleware);
  app.use("/collection/*", authMiddleware);
  app.use("/sample-data/*", authMiddleware);

  // Prevent browser or proxy HTTP caching on authenticated ledger GETs so a
  // refetch right after a write never serves stale balances or lists.
  const noStoreLedgerGet: MiddlewareHandler<AppEnv> = async (ctx, next) => {
    await next();
    if (ctx.req.method === "GET") {
      ctx.header("Cache-Control", "no-store");
    }
  };
  for (const path of [
    "/customers/*",
    "/transactions/*",
    "/dashboard/*",
    "/collection/*",
    "/statements/*",
    "/exports/*",
    "/account/*",
    "/audit-logs/*",
    "/settings/*",
    "/books/*",
    "/auth/me",
  ]) {
    app.use(path, noStoreLedgerGet);
  }

  app.route("/auth", authApp);
  app.route("/audit-logs", auditLogsApp);

  // Direct-navigate Google sign-in: the browser GETs this URL so the state
  // cookie is set same-site. Avoids cross-origin fetch cookie blocking that
  // causes state_mismatch when web and API are on different domains.
  app.get("/api/auth/redirect/google", async (ctx) => {
    const callbackURL =
      ctx.req.query("callbackURL") ||
      ctx.env.WEB_APP_URL?.trim() ||
      trustedOrigins(ctx.env)[0] ||
      "/";
    const errorCallbackURL = resolveErrorCallbackURL(
      ctx.req.query("errorCallbackURL"),
      ctx.env,
    );
    const { auth, connect, release } = getAuth(ctx.env);
    try {
      await connect();
      // Build an internal request that Better Auth can process.
      const internalReq = new Request(
        new URL("/api/auth/sign-in/social", ctx.req.url).href,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            provider: "google",
            callbackURL,
            errorCallbackURL,
          }),
        },
      );
      const res = await auth.handler(internalReq);
      // Forward all state cookies to the real browser response and redirect.
      let googleURL = res.headers.get("location");
      if (!googleURL && res.ok) {
        googleURL = await res
          .json()
          .then((d) => (d as { url?: string })?.url ?? null)
          .catch(() => null);
      }
      if (!googleURL) {
        return ctx.json({ error: "OAuth init failed" }, res.status >= 400 && res.status < 500 ? (res.status as 400) : 500);
      }

      const headers = new Headers();
      const rawHeaders = res.headers as Headers & {
        getSetCookie?: () => string[];
      };
      const setCookies =
        typeof rawHeaders.getSetCookie === "function"
          ? rawHeaders.getSetCookie()
          : res.headers.get("set-cookie")
            ? [res.headers.get("set-cookie")!]
            : [];
      for (const cookie of setCookies) {
        headers.append("set-cookie", cookie);
      }
      headers.set("location", googleURL);
      return new Response(null, { status: 302, headers });
    } finally {
      await release();
    }
  });

  // Better Auth's issuer is /api/auth. Mount discovery at its issuer-specific
  // paths and serve the protected resource metadata at the MCP resource path.
  const handleMcpAuth: MiddlewareHandler<AppEnv> = (ctx) =>
    deps.withDb(ctx, (db) => createAuth(ctx.env, db, "mcp").handler(ctx.req.raw));
  app.get("/.well-known/oauth-protected-resource", handleMcpAuth);
  app.get("/.well-known/oauth-protected-resource/mcp", handleMcpAuth);
  app.get("/.well-known/oauth-authorization-server/api/auth", handleMcpAuth);
  app.get("/api/auth/.well-known/openid-configuration", handleMcpAuth);
  app.get("/api/auth/jwks", handleMcpAuth);
  app.all("/api/auth/oauth2/*", handleMcpAuth);

  // Better Auth (Google-only OAuth) request handler. Per-request instance:
  // Workers secrets and the Hyperdrive connection only exist on `ctx.env`.
  app.all("/api/auth/*", async (ctx) => {
    const { auth, connect, release } = getAuth(ctx.env);
    try {
      await connect();
      const res = await auth.handler(ctx.req.raw);

      // After a successful OAuth callback, Better Auth redirects to the
      // callbackURL and sets a `set-auth-token` header with the Bearer token.
      // Because web and API are on different domains, the session cookie
      // (SameSite=Lax) won't be sent back in cross-origin fetches. Pass the
      // token via URL hash fragment so the web app can store it in localStorage.
      if (
        ctx.req.path.includes("/callback/") &&
        res.status >= 300 &&
        res.status < 400
      ) {
        const token = res.headers.get("set-auth-token");
        const location = res.headers.get("location");
        // Skip fragment token handoff when resuming a same-origin OAuth 2.1
        // authorize flow (the session cookie is already same-site on server-v2).
        const target = location ? new URL(location, ctx.req.url) : null;
        const isOAuthResume =
          target?.origin === new URL(authBaseURL(ctx.env)).origin &&
          target.pathname === "/api/auth/oauth2/authorize";
        if (token && location && !isOAuthResume) {
          const sep = location.includes("#") ? "&" : "#";
          const newHeaders = new Headers(res.headers);
          newHeaders.set("Cache-Control", "no-store");
          newHeaders.set("Pragma", "no-cache");
          newHeaders.set(
            "location",
            `${location}${sep}token=${encodeURIComponent(token)}`,
          );
          return new Response(res.body, {
            status: res.status,
            headers: newHeaders,
          });
        }
      }

      return res;
    } finally {
      await release();
    }
  });

  app.route("/oauth", oauthUiApp);
  app.route("/mcp", mcpApp);
  app.route("/customers", customersApp);
  app.route("/transactions", transactionsApp);
  app.route("/dashboard", dashboardApp);
  app.route("/books", booksApp);
  app.route("/exports", exportsApp);
  app.route("/account", accountApp);
  app.route("/statements", statementsApp);
  app.route("/settings", settingsApp);
  app.route("/collection", collectionApp);
  app.route("/feature-flags", featureFlagsApp);
  app.route("/sample-data", sampleDataApp);

  app.notFound((ctx) => ctx.json({ error: "Not found" }, 404));

  app.onError((err, ctx) => {
    if (err instanceof ApiError) {
      return ctx.json(
        {
          error: err.message,
          ...(err.details ? { details: err.details } : {}),
        },
        err.status,
      );
    }

    console.error("[api] unhandled error", err);
    return ctx.json({ error: "Internal server error" }, 500);
  });

  return app;
}

const app = createApp();

export default app;
