# MCP Server (v2)

Ledger-X exposes an authenticated **Model Context Protocol (MCP) v2** server directly from the `server-v2` Cloudflare Worker (`apps/api`) at `/mcp`.

## Stack

- **MCP SDK v2**: `@modelcontextprotocol/server` (`createMcpHandler` + `McpServer` + `CfWorkerJsonSchemaValidator`), serving both the 2026-07-28 per-request protocol and 2025-era stateless Streamable HTTP fallback from one tool registry.
- **Auth**: OAuth 2.1 with RFC 9728 Protected Resource Metadata and RFC 7591 Dynamic Client Registration via `@better-auth/mcp` + Better Auth's `jwt()` plugin.

## Endpoints

| Endpoint | Purpose |
| --- | --- |
| `POST /mcp` | Streamable HTTP MCP v2 endpoint (requires OAuth 2.1 Bearer access token bound to `resource`) |
| `GET /.well-known/oauth-protected-resource/mcp` | RFC 9728 Protected Resource Metadata |
| `GET /.well-known/oauth-authorization-server/api/auth` | RFC 8414 OAuth 2.1 Authorization Server Metadata |
| `GET /api/auth/.well-known/openid-configuration` | OpenID Connect Discovery |
| `GET /oauth/login` | Same-origin Google OAuth sign-in page for MCP clients |
| `GET /oauth/consent` | Same-origin OAuth 2.1 consent page for MCP clients |
| `POST /api/auth/oauth2/register` | RFC 7591 Dynamic Client Registration |
| `GET /api/auth/oauth2/authorize` | OAuth 2.1 Authorization Endpoint |
| `POST /api/auth/oauth2/token` | OAuth 2.1 Token Endpoint |
| `GET /api/auth/jwks` | JSON Web Key Set |

## Database Migration

The automatic Worker deployment skips database migrations. Existing session authentication runs independently of MCP. Before enabling MCP on a Postgres database, apply migration `0009_add-mcp-oauth-tables.sql` (adds `jwks`, `oauth_client`, `oauth_resource`, `oauth_client_resource`, `oauth_refresh_token`, `oauth_access_token`, `oauth_consent`, and `oauth_client_assertion`):

```bash
cd apps/api
bun run db:migrate
```

## Connecting an MCP Client

Point any OAuth-capable MCP client (Claude Desktop, Cursor, Claude Code, MCP Inspector) at:

- **Production**: `https://server-v2.mayankxdev13.workers.dev/mcp`
- **Local dev**: `http://localhost:8787/mcp`

When the client connects without a token, `/mcp` returns `401 Unauthorized` with an RFC 9728 `WWW-Authenticate` header. The client automatically discovers the OAuth endpoints, registers dynamically, opens your browser to sign in with Google and approve consent, and receives an audience-bound JWT access token.

## Available Tools

Tool discovery and calls use the scopes granted during consent. A session token cannot authorize MCP requests. With only `ledger:write`, mutations return a success acknowledgement and ID without the stored record.

### Read Tools (`ledger:read`)
- `get_default_book` — Return the user's default ledger book, or null before first use.
- `list_customers` — List active customers with outstanding balances and receivables age (optional `search`).
- `get_customer` — Fetch a single customer by UUID with balance and age.
- `list_customer_transactions` — Paginated customer transactions with running balances and totals.
- `get_dashboard_metrics` — Ledger totals (`totalBalance`, `totalCustomers`, `monthlyNet`) and 5 recent transactions.
- `get_dashboard_analytics` — 12-month UTC credit/debit trend, top 10 debtors, aging buckets, and total receivables.
- `get_customer_statement` — Customer account statement with opening/closing balances and chronological entries.
- `get_collection_list` — Customers with positive receivables sorted by `amount` or `age` (respects the `collection` feature flag).

### Write Tools (`ledger:write`)
- `create_customer` — Create a customer in the default book (supports idempotent `id`).
- `update_customer` — Update a customer's name and/or phone.
- `delete_customer` — Soft-delete a customer and cascade soft-delete to their transactions.
- `create_transaction` — Record a whole-rupee `credit` or `debit` transaction (supports `paymentMethod`, `note`, and idempotent `id`).
- `update_transaction` — Update a transaction's amount, type, payment method, or note.
- `delete_transaction` — Soft-delete a transaction.

All write tools record audit entries in `audit_logs` with `metadata.source = "mcp"`.
