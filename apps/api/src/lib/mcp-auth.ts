import { requireMcpAuth } from "@better-auth/mcp";
import type { McpAuthenticator } from "../types/hono";
import { getAuth, mcpResourceURL } from "./better-auth";

function extractBearerToken(request: Request): string {
  const header = request.headers.get("Authorization");
  const match = header?.match(/^(?:Bearer|DPoP)\s+(.+)$/i);
  return match ? match[1].trim() : "";
}

/**
 * Verifies incoming MCP requests using Better Auth's OAuth 2.1 MCP plugin.
 *
 * - Unauthenticated or invalid requests receive a JSON-RPC 401 with an
 *   RFC 9728 `WWW-Authenticate` header pointing MCP clients to
 *   `/.well-known/oauth-protected-resource/mcp`.
 * - Valid audience-bound JWT access tokens are verified against Better Auth's
 *   in-process JWKS and forwarded to the MCP handler with the authenticated
 *   user's `sub` claim.
 */
export const authenticateMcp: McpAuthenticator = async (ctx, handler) => {
  const resource = mcpResourceURL(ctx.env);
  const { auth, connect, release } = getAuth(ctx.env);

  try {
    await connect();
    const protectedHandler = requireMcpAuth(
      auth,
      async (request, claims) => {
        const userId = typeof claims.sub === "string" ? claims.sub : "";
        if (!userId) {
          return new Response(
            JSON.stringify({
              jsonrpc: "2.0",
              error: {
                code: -32000,
                message: "Access token is missing subject claim",
              },
              id: null,
            }),
            {
              status: 401,
              headers: { "Content-Type": "application/json" },
            },
          );
        }

        const clientId =
          typeof claims.azp === "string"
            ? claims.azp
            : typeof claims.client_id === "string"
              ? claims.client_id
              : "";
        const scopes =
          typeof claims.scope === "string"
            ? claims.scope.split(/\s+/).filter(Boolean)
            : [];

        return handler(request, {
          userId,
          token: extractBearerToken(request),
          clientId,
          scopes,
          expiresAt: typeof claims.exp === "number" ? claims.exp : undefined,
        });
      },
      { resource },
    );

    return await protectedHandler(ctx.req.raw);
  } finally {
    await release();
  }
};
