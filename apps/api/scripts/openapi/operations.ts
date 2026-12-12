import { z, type ZodType } from "zod";
import * as validators from "../../src/validators";
import {
  errorResponses,
  jsonResponse,
  pathParameter,
  queryParameters,
  ref,
  type JsonSchema,
  type Parameter,
} from "./schema";

export type OperationDefinition = {
  summary: string;
  description?: string;
  tags: string[];
  auth: boolean | "mcpAccessToken";
  parameters?: Parameter[];
  requestBody?: {
    schema: ZodType;
    required?: boolean;
  };
  responses: Record<string, JsonSchema>;
};

const dateTimeParameter: JsonSchema = { type: "string", format: "date-time" };

function idParameter(description: string): Parameter {
  return pathParameter("id", description);
}

function csvResponse(description: string): JsonSchema {
  return {
    description,
    content: {
      "text/csv": {
        schema: { type: "string" },
      },
    },
  };
}

/**
 * One entry per mounted route, keyed by the Hono route as
 * `<METHOD> <path>`. The generator refuses to run when this map and the live
 * `app.routes` list disagree in either direction.
 */
export const OPERATIONS: Record<string, OperationDefinition> = {
  "GET /auth/me": {
    summary: "Get the current authenticated user",
    tags: ["auth"],
    auth: true,
    responses: {
      200: jsonResponse("Authenticated user", ref("AuthMe")),
      ...errorResponses(401),
    },
  },
  "POST /auth/logout": {
    summary: "Revoke the current session",
    tags: ["auth"],
    auth: true,
    responses: {
      200: jsonResponse("Session revoked", ref("Success")),
      ...errorResponses(401),
    },
  },
  "GET /api/auth/redirect/google": {
    summary: "Start a direct-navigation Google sign-in",
    description:
      "Browser entry point that sets the OAuth state cookie same-site and redirects to Google.",
    tags: ["auth"],
    auth: false,
    parameters: [
      {
        name: "callbackURL",
        in: "query",
        required: false,
        description: "Where to send the browser after sign-in.",
        schema: { type: "string", format: "uri" },
      },
      {
        name: "errorCallbackURL",
        in: "query",
        required: false,
        description: "Where to send the browser when OAuth sign-in fails.",
        schema: { type: "string", format: "uri" },
      },
    ],
    responses: {
      302: {
        description: "Redirect to the Google OAuth consent screen",
        headers: {
          Location: {
            description: "Google OAuth URL",
            schema: { type: "string", format: "uri" },
          },
        },
      },
      ...errorResponses(500),
    },
  },
  "ALL /api/auth/*": {
    summary: "Better Auth request handler",
    description:
      "Pass-through for all Better Auth endpoints (OAuth callback, session, sign-out, OAuth 2.1 MCP provider, JWKS). Every HTTP method is handled.",
    tags: ["auth"],
    auth: false,
    responses: {
      200: { description: "Response produced by the Better Auth handler" },
    },
  },
  "GET /.well-known/oauth-protected-resource": {
    summary: "OAuth 2.0 Protected Resource Metadata (RFC 9728)",
    description:
      "Serves RFC 9728 protected resource metadata for MCP OAuth discovery (GET/HEAD).",
    tags: ["mcp"],
    auth: false,
    responses: {
      200: { description: "Protected resource metadata JSON" },
    },
  },
  "GET /.well-known/oauth-protected-resource/mcp": {
    summary: "OAuth 2.0 Protected Resource Metadata for path-scoped resources",
    description:
      "Serves RFC 9728 protected resource metadata for resource paths such as `/mcp` (GET/HEAD).",
    tags: ["mcp"],
    auth: false,
    responses: {
      200: { description: "Protected resource metadata JSON" },
    },
  },
  "GET /.well-known/oauth-authorization-server/api/auth": {
    summary: "OAuth 2.0 Authorization Server Metadata (path-scoped)",
    description:
      "Serves path-scoped RFC 8414 authorization server discovery metadata (GET/HEAD).",
    tags: ["mcp"],
    auth: false,
    responses: {
      200: { description: "Authorization server metadata JSON" },
    },
  },
  "GET /api/auth/.well-known/openid-configuration": {
    summary: "OpenID Connect Discovery Metadata",
    description: "Serves OpenID Connect provider configuration metadata (GET/HEAD).",
    tags: ["mcp"],
    auth: false,
    responses: {
      200: { description: "OpenID configuration JSON" },
    },
  },
  "GET /oauth/login": {
    summary: "Same-origin Google sign-in page for MCP OAuth 2.1",
    description:
      "Renders a browser sign-in page that redirects through `/api/auth/redirect/google` and resumes `/api/auth/oauth2/authorize`.",
    tags: ["mcp"],
    auth: false,
    responses: {
      200: {
        description: "HTML login page",
        content: { "text/html": { schema: { type: "string" } } },
      },
    },
  },
  "GET /oauth/consent": {
    summary: "Same-origin consent page for MCP OAuth 2.1",
    description:
      "Renders the OAuth 2.1 consent UI where users approve or deny requested MCP scopes.",
    tags: ["mcp"],
    auth: false,
    responses: {
      200: {
        description: "HTML consent page",
        content: { "text/html": { schema: { type: "string" } } },
      },
    },
  },
  "GET /api/auth/jwks": {
    summary: "OAuth public signing keys",
    tags: ["mcp"],
    auth: false,
    responses: { 200: { description: "JSON Web Key Set" } },
  },
  "ALL /api/auth/oauth2/*": {
    summary: "Better Auth OAuth 2.1 provider",
    description: "Handles registration, authorization, consent and token exchange across HTTP methods.",
    tags: ["mcp"],
    auth: false,
    responses: { 200: { description: "OAuth provider response" } },
  },
  "POST /mcp": {
    summary: "Model Context Protocol (MCP) v2 Streamable HTTP endpoint",
    description:
      "Authenticated MCP v2 endpoint protected by Better Auth OAuth 2.1 (`@better-auth/mcp`) and served via `@modelcontextprotocol/server`. Supports modern 2026-07-28 per-request MCP traffic and 2025-era stateless Streamable HTTP.",
    tags: ["mcp"],
    auth: "mcpAccessToken",
    requestBody: {
      schema: z.object({
        jsonrpc: z.literal("2.0"),
        id: z.union([z.string(), z.number().int()]).optional(),
        method: z.string(),
        params: z.looseObject({}).optional(),
      }),
    },
    responses: {
      200: {
        description: "JSON-RPC 2.0 response or SSE stream",
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["jsonrpc", "id"],
              properties: {
                jsonrpc: { type: "string", enum: ["2.0"] },
                id: { oneOf: [{ type: "string" }, { type: "number" }] },
                result: { type: "object", additionalProperties: true },
                error: { type: "object", additionalProperties: true },
              },
            },
          },
          "text/event-stream": { schema: { type: "string" } },
        },
      },
      202: { description: "Notification accepted" },
      401: {
        description:
          "Unauthenticated; includes RFC 9728 `WWW-Authenticate` header for OAuth discovery",
      },
    },
  },

  "GET /audit-logs": {
    summary: "List the caller's audit entries",
    tags: ["audit-logs"],
    auth: true,
    parameters: queryParameters(validators.auditQuerySchema, {
      from: dateTimeParameter,
      to: dateTimeParameter,
    }),
    responses: {
      200: jsonResponse("Paginated audit entries", ref("AuditLogPage")),
      ...errorResponses(400, 401),
    },
  },
  "GET /audit-logs/:id": {
    summary: "Get one audit entry",
    tags: ["audit-logs"],
    auth: true,
    parameters: [idParameter("Audit entry id")],
    responses: {
      200: jsonResponse("Audit entry", ref("AuditLog")),
      ...errorResponses(400, 401, 404),
    },
  },

  "GET /customers": {
    summary: "List non-deleted customers",
    tags: ["customers"],
    auth: true,
    responses: {
      200: jsonResponse(
        "Array of customers",
        { type: "array", items: ref("Customer") },
      ),
      ...errorResponses(401),
    },
  },
  "GET /customers/balances": {
    summary: "Get balance and aging map for non-deleted customers",
    tags: ["customers"],
    auth: true,
    responses: {
      200: jsonResponse("Map of customer balances", {
        type: "object",
        additionalProperties: {
          type: "object",
          properties: {
            outstanding: { type: "integer" },
            ageDays: { type: "integer", nullable: true },
          },
          required: ["outstanding"],
        },
      }),
      ...errorResponses(401),
    },
  },
  "GET /customers/:id": {
    summary: "Get a single customer",
    tags: ["customers"],
    auth: true,
    parameters: [idParameter("Customer id")],
    responses: {
      200: jsonResponse("Customer", ref("Customer")),
      ...errorResponses(400, 401, 404),
    },
  },
  "POST /customers": {
    summary: "Create a customer",
    description:
      "A client-supplied id makes the request idempotent for offline replays.",
    tags: ["customers"],
    auth: true,
    requestBody: { schema: validators.createCustomerSchema },
    responses: {
      201: jsonResponse("Customer created or replayed", ref("Customer")),
      ...errorResponses(400, 401, 404),
    },
  },
  "PUT /customers/:id": {
    summary: "Update a customer",
    tags: ["customers"],
    auth: true,
    parameters: [idParameter("Customer id")],
    requestBody: { schema: validators.updateCustomerSchema },
    responses: {
      200: jsonResponse("Updated customer", ref("Customer")),
      ...errorResponses(400, 401, 404),
    },
  },
  "DELETE /customers/:id": {
    summary: "Soft-delete a customer and their transactions",
    tags: ["customers"],
    auth: true,
    parameters: [idParameter("Customer id")],
    responses: {
      200: jsonResponse("Customer deleted", ref("Success")),
      ...errorResponses(400, 401, 404),
    },
  },

  "GET /transactions/customers/:id/transactions": {
    summary: "List a customer's transactions",
    description:
      "Paginated, newest first, with a running balance computed over the filtered set.",
    tags: ["transactions"],
    auth: true,
    parameters: [
      idParameter("Customer id"),
      ...queryParameters(validators.transactionListQuerySchema, {
        start: dateTimeParameter,
        end: dateTimeParameter,
      }),
    ],
    responses: {
      200: jsonResponse("Paginated transactions", ref("TransactionPage")),
      ...errorResponses(400, 401),
    },
  },
  "GET /transactions/:id": {
    summary: "Get a single transaction",
    tags: ["transactions"],
    auth: true,
    parameters: [idParameter("Transaction id")],
    responses: {
      200: jsonResponse("Transaction", ref("Transaction")),
      ...errorResponses(400, 401, 404),
    },
  },
  "POST /transactions": {
    summary: "Create a transaction",
    description:
      "A client-supplied id makes the request idempotent for offline replays.",
    tags: ["transactions"],
    auth: true,
    requestBody: { schema: validators.createTransactionSchema },
    responses: {
      201: jsonResponse("Transaction created or replayed", ref("Transaction")),
      ...errorResponses(400, 401, 404),
    },
  },
  "PUT /transactions/:id": {
    summary: "Update a transaction",
    tags: ["transactions"],
    auth: true,
    parameters: [idParameter("Transaction id")],
    requestBody: { schema: validators.updateTransactionSchema },
    responses: {
      200: jsonResponse("Updated transaction", ref("Transaction")),
      ...errorResponses(400, 401, 404),
    },
  },
  "DELETE /transactions/:id": {
    summary: "Soft-delete a transaction",
    tags: ["transactions"],
    auth: true,
    parameters: [idParameter("Transaction id")],
    responses: {
      200: jsonResponse("Transaction deleted", ref("Success")),
      ...errorResponses(400, 401, 404),
    },
  },

  "GET /dashboard/metrics": {
    summary: "Get dashboard totals",
    tags: ["dashboard"],
    auth: true,
    responses: {
      200: jsonResponse("Dashboard metrics", ref("DashboardMetrics")),
      ...errorResponses(401),
    },
  },
  "GET /dashboard/recent-transactions": {
    summary: "Get the five most recent transactions",
    tags: ["dashboard"],
    auth: true,
    responses: {
      200: jsonResponse(
        "Recent transactions",
        { type: "array", items: ref("Transaction") },
      ),
      ...errorResponses(401),
    },
  },
  "GET /dashboard/analytics": {
    summary: "Get 12-month trend, top debtors, and aging",
    tags: ["dashboard"],
    auth: true,
    responses: {
      200: jsonResponse("Dashboard analytics", ref("Analytics")),
      ...errorResponses(401),
    },
  },

  "GET /books": {
    summary: "Get the caller's default book",
    description: "Creates the default book on first use.",
    tags: ["books"],
    auth: true,
    responses: {
      200: jsonResponse("Default book", ref("Book")),
      ...errorResponses(401),
    },
  },

  "GET /exports/customers.csv": {
    summary: "Export customers as CSV",
    description: "Excludes deleted and sample rows.",
    tags: ["exports"],
    auth: true,
    responses: {
      200: csvResponse("CSV attachment of customers"),
      ...errorResponses(401),
    },
  },
  "GET /exports/transactions.csv": {
    summary: "Export transactions as CSV",
    description: "Excludes deleted and sample rows.",
    tags: ["exports"],
    auth: true,
    parameters: [
      {
        name: "customerId",
        in: "query",
        required: false,
        description: "Optional customer UUID to scope exported transactions.",
        schema: { type: "string", format: "uuid" },
      },
    ],
    responses: {
      200: csvResponse("CSV attachment of transactions"),
      ...errorResponses(400, 401),
    },
  },

  "GET /account/export": {
    summary: "Export the full account archive",
    description: "Includes soft-deleted rows; excludes sample rows.",
    tags: ["account"],
    auth: true,
    responses: {
      200: jsonResponse("Complete account archive", ref("AccountArchive")),
      ...errorResponses(401),
    },
  },
  "DELETE /account": {
    summary: "Delete the account and its data",
    description:
      "Requires the exact confirmation body and is irreversible. Audit entries survive.",
    tags: ["account"],
    auth: true,
    requestBody: { schema: validators.deleteAccountSchema },
    responses: {
      200: jsonResponse("Account deleted", ref("Success")),
      ...errorResponses(400, 401, 403),
    },
  },

  "GET /statements/customers/:id": {
    summary: "Get a customer statement",
    description:
      "Computes opening/closing balances and per-entry running balances for an optional date range.",
    tags: ["statements"],
    auth: true,
    parameters: [
      idParameter("Customer id"),
      ...queryParameters(validators.statementQuerySchema, {
        start: dateTimeParameter,
        end: dateTimeParameter,
      }),
    ],
    responses: {
      200: jsonResponse("Statement model", ref("Statement")),
      ...errorResponses(400, 401, 404),
    },
  },

  "GET /settings": {
    summary: "Get the caller's settings",
    tags: ["settings"],
    auth: true,
    responses: {
      200: jsonResponse("UPI and onboarding settings", ref("Settings")),
      ...errorResponses(401),
    },
  },
  "PUT /settings": {
    summary: "Update the caller's settings",
    description: "Partial update; null clears a field.",
    tags: ["settings"],
    auth: true,
    requestBody: { schema: validators.settingsUpdateSchema },
    responses: {
      200: jsonResponse("Updated settings", ref("Settings")),
      ...errorResponses(400, 401, 403),
    },
  },

  "GET /collection": {
    summary: "List customers with an outstanding balance",
    tags: ["collection"],
    auth: true,
    parameters: queryParameters(validators.collectionQuerySchema),
    responses: {
      200: jsonResponse("Outstanding receivables", ref("CollectionResponse")),
      ...errorResponses(400, 401, 404),
    },
  },

  "GET /feature-flags": {
    summary: "Read the feature-flag registry",
    description:
      "The administrator-owned registry of feature flags. The values are read-only: no user can change them.",
    tags: ["feature-flags"],
    auth: false,
    responses: {
      200: jsonResponse("Feature flags", ref("FeatureFlagsResponse")),
    },
  },

  "POST /sample-data": {
    summary: "Seed sample customers and transactions",
    tags: ["sample-data"],
    auth: true,
    responses: {
      200: jsonResponse("Existing sample records (already seeded)", ref("SampleDataResult")),
      201: jsonResponse("Created sample records", ref("SampleDataResult")),
      ...errorResponses(401, 403),
    },
  },
  "DELETE /sample-data": {
    summary: "Remove only the sample records",
    tags: ["sample-data"],
    auth: true,
    responses: {
      200: jsonResponse("Sample records removed", ref("Success")),
      ...errorResponses(401),
    },
  },
};

export const OPERATION_KEYS = Object.keys(OPERATIONS);
