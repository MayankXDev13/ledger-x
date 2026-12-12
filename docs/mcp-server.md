# MCP Server (v2)

Ledger-X exposes an authenticated **Model Context Protocol (MCP) v2** server
directly from the `server-v2` Cloudflare Worker (`apps/api`) at `/mcp`. It lets
MCP-compatible AI assistants read balances, statements, receivables, and
analytics, and record customers and transactions on behalf of an authenticated
Ledger-X user.

## Architecture & Stack

- **Server identity**: `ledger-x-v2` (`version: 2.0.0`), instantiated per
  request and bound to the authenticated user's `sub` claim and granted scopes
  (`apps/api/src/mcp/server.ts`).
- **Transport & SDK**: `@modelcontextprotocol/server` (`createMcpHandler` +
  `McpServer` + `CfWorkerJsonSchemaValidator`), serving both the 2026-07-28
  per-request protocol and 2025-era stateless Streamable HTTP fallback from a
  single tool registry over `POST /mcp`. `CfWorkerJsonSchemaValidator` runs
  schema validation cleanly inside Cloudflare Workers without `eval` or
  `new Function`.
- **Caching**: Every `/mcp` response sets `Cache-Control: no-store`.
- **Auth**: OAuth 2.1 with RFC 9728 Protected Resource Metadata, RFC 8414 /
  OpenID Connect Discovery, and RFC 7591 Dynamic Client Registration via
  `@better-auth/mcp` and Better Auth's `jwt()` plugin
  (`apps/api/src/lib/better-auth.ts`, `apps/api/src/lib/mcp-auth.ts`).

## Connecting an MCP Client

Point any OAuth-capable MCP client at the Streamable HTTP endpoint:

- **Production**: `https://server-v2.mayankxdev13.workers.dev/mcp`
- **Local dev**: `http://localhost:8787/mcp`

### Claude Code

```bash
claude mcp add --transport http ledger-x https://server-v2.mayankxdev13.workers.dev/mcp
```

Then run `/mcp` inside Claude Code and select `ledger-x` to sign in with Google
and approve the requested scopes.

### Cursor

Add the server to `.cursor/mcp.json` (project) or `~/.cursor/mcp.json` (global):

```json
{
  "mcpServers": {
    "ledger-x": {
      "url": "https://server-v2.mayankxdev13.workers.dev/mcp"
    }
  }
}
```

### Claude Desktop

Open **Settings → Connectors → Add custom connector**, enter a name (e.g.
`Ledger-X`) and the remote MCP URL
`https://server-v2.mayankxdev13.workers.dev/mcp`, then complete the Google
sign-in and consent prompt in your browser.

### MCP Inspector

```bash
npx @modelcontextprotocol/inspector
```

Choose **Streamable HTTP** transport, enter `http://localhost:8787/mcp` (or the
production URL), and connect. The Inspector will follow the OAuth 2.1 discovery
and consent flow automatically.

## Authentication & OAuth 2.1 Flow

Regular Better Auth session tokens **cannot** authorize `/mcp` requests. MCP
clients must obtain an audience-bound OAuth 2.1 JWT access token targeting the
canonical resource URL (`<BETTER_AUTH_URL>/mcp`):

1. **Challenge**: An unauthenticated `POST /mcp` returns `401 Unauthorized`
   with a JSON-RPC error body and an RFC 9728 `WWW-Authenticate` header
   pointing to `/.well-known/oauth-protected-resource/mcp`.
2. **Discovery**: The client reads `GET /.well-known/oauth-protected-resource/mcp`
   to discover `resource` and `authorization_servers` (`<BETTER_AUTH_URL>/api/auth`),
   then fetches `GET /.well-known/oauth-authorization-server/api/auth` (or
   `GET /api/auth/.well-known/openid-configuration`).
3. **Dynamic Client Registration**: The client registers via
   `POST /api/auth/oauth2/register` (RFC 7591; unauthenticated registration is
   enabled and public PKCE clients are supported).
4. **Sign-in & Consent**: The client opens the user's browser to
   `GET /api/auth/oauth2/authorize` with PKCE (`S256`) and `resource`.
   - Unauthenticated users are redirected to same-origin `GET /oauth/login`,
     which signs in via Google (`/api/auth/redirect/google`) so the session
     cookie is set same-site on `server-v2`, then resumes `/api/auth/oauth2/authorize`.
   - Signed-in users review requested scopes on same-origin `GET /oauth/consent`
     and approve or deny via `POST /api/auth/oauth2/consent`.
5. **Token Exchange & Verification**: The client exchanges the authorization
   code at `POST /api/auth/oauth2/token` for an audience-bound JWT access token
   (and refresh token if `offline_access` was granted). Each `POST /mcp` call
   verifies the token against Better Auth's in-process JWKS (`GET /api/auth/jwks`).

CORS on `server-v2` allows `Content-Type`, `Authorization`,
`MCP-Protocol-Version`, `Mcp-Session-Id`, and `DPoP` headers, and exposes
`WWW-Authenticate`, `MCP-Protocol-Version`, and `Mcp-Session-Id` for origins in
`TRUSTED_ORIGINS`.

## Scopes & Access Control

| Scope | Description |
| --- | --- |
| `openid` | Verify your Ledger-X identity |
| `profile` | Read your name and profile photo |
| `email` | Read your email address |
| `offline_access` | Keep access active with refresh tokens |
| `ledger:read` | Read your customers, transactions, statements, collection list, and analytics |
| `ledger:write` | Create, update, and delete customers and transactions |

**Enforcement rules:**

- Tools are registered **per request** based on the token's granted scopes. A
  client without `ledger:read` does not see read tools in `tools/list` and
  cannot invoke them directly via `tools/call`; the same applies to
  `ledger:write` for write tools.
- **Write-only isolation**: When a token has `ledger:write` **without**
  `ledger:read`, `create_customer`, `update_customer`, `create_transaction`,
  and `update_transaction` return `{ "success": true, "id": "<uuid>" }` instead
  of the stored record so idempotent replays and partial updates never leak
  existing private fields.

## Endpoints

| Endpoint | Purpose |
| --- | --- |
| `POST /mcp` | Streamable HTTP MCP v2 endpoint (requires OAuth 2.1 Bearer access token bound to `resource`) |
| `GET /.well-known/oauth-protected-resource` | RFC 9728 Protected Resource Metadata (root alias) |
| `GET /.well-known/oauth-protected-resource/mcp` | RFC 9728 Protected Resource Metadata for `/mcp` |
| `GET /.well-known/oauth-authorization-server/api/auth` | RFC 8414 OAuth 2.1 Authorization Server Metadata |
| `GET /api/auth/.well-known/openid-configuration` | OpenID Connect Discovery |
| `GET /oauth/login` | Same-origin Google OAuth sign-in page for MCP clients |
| `GET /oauth/consent` | Same-origin OAuth 2.1 consent page for MCP clients |
| `POST /api/auth/oauth2/consent` | Submit user consent decision (`accept`, `oauth_query`) |
| `POST /api/auth/oauth2/register` | RFC 7591 Dynamic Client Registration |
| `GET /api/auth/oauth2/authorize` | OAuth 2.1 Authorization Endpoint |
| `POST /api/auth/oauth2/token` | OAuth 2.1 Token Endpoint |
| `GET /api/auth/jwks` | JSON Web Key Set |

## Tool Reference

### Domain Conventions

- **Currency**: All amounts are positive whole Indian rupees (integers, max
  `2,147,483,647`).
- **Transaction types**: `credit` increases what a customer owes; `debit`
  records a payment received from a customer.
- **Single default book**: All writes resolve the user's default book
  server-side (creating it lazily on `create_customer` if needed).
- **Date ranges**: `start` and `end` accept ISO 8601 or `YYYY-MM-DD` strings.
  Date-only `end` values expand inclusively to `23:59:59.999Z`. Passing
  `start` after `end` returns an error result.
- **Errors**: Domain errors (not found, invalid date range, disabled feature
  flag) return an MCP tool result with `isError: true` and a plain-text message.

### Read Tools (`ledger:read`)

All read tools are annotated with `readOnlyHint: true` and `idempotentHint: true`.

#### `get_default_book`
Return the authenticated user's default ledger book, or `null` before first use.
- **Parameters**: None.
- **Returns**: Book record or `null`.

#### `list_customers`
List all active (non-deleted) customers with each customer's outstanding
balance (whole rupees) and receivables age in days.
- **Parameters**:
  - `search` (`string`, optional, trimmed, max 120 chars) — case-insensitive
    substring filter on customer `name` or `phone`.
- **Returns**: `{ customers: Array<Customer & { outstanding: number, ageDays: number | null }>, count: number }`.

#### `get_customer`
Fetch a single active customer by UUID with their current outstanding balance
and receivables age in days.
- **Parameters**:
  - `customerId` (`string`, UUID, required).
- **Returns**: `Customer & { outstanding: number, ageDays: number | null }`, or
  `Customer not found` error.

#### `list_customer_transactions`
List paginated transactions for a customer (newest first) with cumulative
running balances and aggregate totals.
- **Parameters**:
  - `customerId` (`string`, UUID, required).
  - `page` (`integer`, `1`–`10000`, default `1`).
  - `pageSize` (`integer`, `1`–`100`, default `20`).
  - `start` (`string`, ISO / `YYYY-MM-DD`, optional, inclusive).
  - `end` (`string`, ISO / `YYYY-MM-DD`, optional, inclusive).
- **Returns**: Paginated transaction history with running balances and totals.

#### `get_dashboard_metrics`
Get high-level ledger metrics and recent activity across active customers.
- **Parameters**: None.
- **Returns**: `{ totalBalance, totalCustomers, monthlyNet, recentTransactions }`
  (`monthlyNet` is computed from the start of the current UTC month;
  `recentTransactions` contains the 5 most recent transactions).

#### `get_dashboard_analytics`
Get 12-month UTC credit/debit trend, top 10 debtors, receivables aging buckets,
and total receivables.
- **Parameters**: None.
- **Returns**: Same analytics payload as `GET /dashboard/analytics` (see
  `docs/dashboard-analytics.md`).

#### `get_customer_statement`
Compute a customer's account statement for an optional date range.
- **Parameters**:
  - `customerId` (`string`, UUID, required).
  - `start` (`string`, ISO / `YYYY-MM-DD`, optional).
  - `end` (`string`, ISO / `YYYY-MM-DD`, optional).
- **Returns**: Statement model with opening balance, closing balance, total
  credit/debit, and chronological entries with running balance (see
  `docs/statements.md`).

#### `get_collection_list`
List customers with a positive outstanding balance (receivables). Respects the
administrator-owned `collection` feature flag (returns
`Collection is not available` when disabled).
- **Parameters**:
  - `sort` (`"amount" | "age"`, default `"amount"`).
- **Returns**: Receivables collection list sorted by amount descending or
  oldest unpaid credit age (see `docs/upi-collection.md`).

### Write Tools (`ledger:write`)

All write tools record an append-only entry in `audit_logs` with
`metadata.source = "mcp"`.

#### `create_customer`
Create a customer in the user's default ledger book. Supports an optional
client-generated UUID for idempotent retries; if a customer with that `id`
already exists for the caller, it is returned without creating a duplicate or
writing a second audit log.
- **Annotations**: `readOnlyHint: false`, `destructiveHint: false`, `idempotentHint: false`.
- **Parameters**:
  - `id` (`string`, UUID, optional) — idempotency key.
  - `name` (`string`, required, trimmed, 1–120 chars).
  - `phone` (`string`, required, trimmed, 1–32 chars).
- **Returns**: Created (or existing) customer record when `ledger:read` is also
  granted, or `{ success: true, id }` with write-only scope.
- **Audit**: `customer.create` (`metadata: { source: "mcp" }`).

#### `update_customer`
Update an active customer's name and/or phone number.
- **Annotations**: `readOnlyHint: false`, `destructiveHint: false`, `idempotentHint: true`.
- **Parameters**:
  - `customerId` (`string`, UUID, required).
  - `name` (`string`, optional, trimmed, 1–120 chars).
  - `phone` (`string`, optional, trimmed, 1–32 chars).
- **Returns**: Updated customer record (or `{ success: true, id }` with
  write-only scope), or `Customer not found` error.
- **Audit**: `customer.update` (`metadata: { ...updates, source: "mcp" }`).

#### `delete_customer`
Soft-delete an active customer and cascade soft-delete to all of their
transactions inside a database transaction.
- **Annotations**: `readOnlyHint: false`, `destructiveHint: true`, `idempotentHint: false`.
- **Parameters**:
  - `customerId` (`string`, UUID, required).
- **Returns**: `{ success: true, customerId }`, or `Customer not found` error.
- **Audit**: `customer.delete` (`metadata: { source: "mcp" }`).

#### `create_transaction`
Record a `credit` or `debit` transaction for an active customer. Supports an
optional client-generated UUID for idempotent retries.
- **Annotations**: `readOnlyHint: false`, `destructiveHint: false`, `idempotentHint: false`.
- **Parameters**:
  - `id` (`string`, UUID, optional) — idempotency key.
  - `customerId` (`string`, UUID, required).
  - `amount` (`integer`, required, `1`–`2147483647`, whole rupees).
  - `type` (`"credit" | "debit"`, required).
  - `paymentMethod` (`"cash" | "upi" | "other" | null`, optional).
  - `note` (`string`, optional, max 500 chars).
- **Returns**: Created (or existing) transaction record (or
  `{ success: true, id }` with write-only scope), or `Customer not found` error.
- **Audit**: `transaction.create` (`metadata: { customerId, type, amount, source: "mcp" }`).

#### `update_transaction`
Update an active transaction's amount, type, payment method, or note.
- **Annotations**: `readOnlyHint: false`, `destructiveHint: false`, `idempotentHint: true`.
- **Parameters**:
  - `transactionId` (`string`, UUID, required).
  - `amount` (`integer`, optional, `1`–`2147483647`).
  - `type` (`"credit" | "debit"`, optional).
  - `paymentMethod` (`"cash" | "upi" | "other" | null`, optional).
  - `note` (`string`, optional, max 500 chars).
- **Returns**: Updated transaction record (or `{ success: true, id }` with
  write-only scope), or `Transaction not found` error.
- **Audit**: `transaction.update` (`metadata: { ...updates, source: "mcp" }`).

#### `delete_transaction`
Soft-delete a single active transaction by UUID.
- **Annotations**: `readOnlyHint: false`, `destructiveHint: true`, `idempotentHint: false`.
- **Parameters**:
  - `transactionId` (`string`, UUID, required).
- **Returns**: `{ success: true, transactionId }`, or `Transaction not found`
  error.
- **Audit**: `transaction.delete` (`metadata: { source: "mcp" }`).

## Database Migration

The automatic Worker deployment skips database migrations. Existing session
authentication runs independently of MCP. Before enabling MCP on a Postgres
database, apply migration `0009_add-mcp-oauth-tables.sql`, which creates the
OAuth 2.1 and JWKS tables (`jwks`, `oauth_client`, `oauth_resource`,
`oauth_client_resource`, `oauth_refresh_token`, `oauth_access_token`,
`oauth_consent`, and `oauth_client_assertion`):

```bash
cd apps/api
bun run db:migrate
```

## Local Development & Testing

Ensure `apps/api/.dev.vars` defines `BETTER_AUTH_SECRET`, `GOOGLE_CLIENT_ID`,
`GOOGLE_CLIENT_SECRET`, and (optionally) `BETTER_AUTH_URL` (defaults to
`http://localhost:8787`), then start the Worker:

```bash
cd apps/api
bun run dev
```

Run the MCP unit and end-to-end OAuth discovery/PKCE/consent tests (no live
database required; uses `FakeDb` and in-memory PGlite):

```bash
cd apps/api
bun test src/test/mcp.test.ts src/test/mcp-oauth.test.ts
```
