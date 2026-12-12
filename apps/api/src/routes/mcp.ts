import { createMcpHandler } from "@modelcontextprotocol/server";
import { Hono } from "hono";
import { authenticateMcp as defaultAuthenticateMcp } from "../lib/mcp-auth";
import { createLedgerMcpServer } from "../mcp/server";
import type { AppEnv } from "../types/hono";

const mcpApp = new Hono<AppEnv>();

/**
 * Streamable HTTP MCP v2 endpoint (`/mcp`).
 *
 * Authentication is enforced per request via Better Auth's `@better-auth/mcp`
 * OAuth 2.1 verifier (`requireMcpAuth`). Verified requests are handed to
 * `@modelcontextprotocol/server`'s `createMcpHandler`, which serves both
 * 2026-07-28 per-request MCP traffic and 2025-era stateless Streamable HTTP
 * fallback from the same tool definitions.
 */
mcpApp.post("/", async (ctx) => {
  const authenticate = ctx.get("deps").authenticateMcp ?? defaultAuthenticateMcp;

  return authenticate(ctx, async (request, auth) => {
    const handler = createMcpHandler(() =>
      createLedgerMcpServer(ctx, auth.userId, auth.scopes),
    );

    const response = await handler.fetch(request, {
      authInfo: {
        token: auth.token,
        clientId: auth.clientId,
        scopes: auth.scopes,
        expiresAt: auth.expiresAt,
        extra: { userId: auth.userId },
      },
    });

    const headers = new Headers(response.headers);
    headers.set("Cache-Control", "no-store");

    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  });
});

export default mcpApp;
