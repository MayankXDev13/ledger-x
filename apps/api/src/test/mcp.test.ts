import { describe, expect, test } from "bun:test";
import { createMcpProtectedRequestHandler } from "@better-auth/mcp";
import { authBaseURL, mcpResourceURL } from "../lib/better-auth";
import type { McpAuthenticator } from "../types/hono";
import {
  FakeDb,
  makeTestApp,
  queueFlags,
  requestApp,
  testUser,
  useFakeDb,
} from "./helpers";

const CUSTOMER_ID = "11111111-1111-4111-8111-111111111111";
const BOOK_ID = "22222222-2222-4222-8222-222222222222";
const TX_ID = "33333333-3333-4333-8333-333333333333";

function fakeAuthenticateMcp(
  scopes = ["openid", "ledger:read", "ledger:write"],
  userId = testUser.id,
  validToken = "mcp-valid-token",
): McpAuthenticator {
  return async (ctx, handler) => {
    const authHeader = ctx.req.header("Authorization");
    const match = authHeader?.match(/^Bearer\s+(.+)$/i);
    const token = match?.[1]?.trim();

    if (!token || token !== validToken) {
      const resource = mcpResourceURL(ctx.env);
      const resourcePath = new URL(resource).pathname.replace(/\/$/, "");
      const origin = new URL(resource).origin;
      return new Response(
        JSON.stringify({
          jsonrpc: "2.0",
          error: { code: -32000, message: "Unauthorized" },
          id: null,
        }),
        {
          status: 401,
          headers: {
            "Content-Type": "application/json",
            "WWW-Authenticate": `Bearer resource_metadata="${origin}/.well-known/oauth-protected-resource${resourcePath}"`,
          },
        },
      );
    }

    return handler(ctx.req.raw, {
      userId,
      token,
      clientId: "test-mcp-client",
      scopes,
      expiresAt: Math.floor(Date.now() / 1000) + 3600,
    });
  };
}

function mcpPost(
  app: ReturnType<typeof makeTestApp>,
  body: unknown,
  token: string | null = "mcp-valid-token",
) {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json, text/event-stream",
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return requestApp(app, "/mcp", {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
}

async function parseMcpResponse(
  res: Response,
): Promise<Record<string, unknown>> {
  const contentType = res.headers.get("Content-Type") ?? "";
  const text = await res.text();
  if (contentType.includes("text/event-stream")) {
    const dataLine = text.split("\n").find((line) => line.startsWith("data: "));
    if (!dataLine) throw new Error(`No SSE data line in response: ${text}`);
    return JSON.parse(dataLine.slice("data: ".length)) as Record<
      string,
      unknown
    >;
  }
  return JSON.parse(text) as Record<string, unknown>;
}

describe("MCP v2 URL helpers", () => {
  test("resolves canonical MCP resource URL from BETTER_AUTH_URL", () => {
    expect(
      authBaseURL({
        HYPERDRIVE: {} as Hyperdrive,
        BETTER_AUTH_URL: "https://server-v2.mayankxdev13.workers.dev/",
      }),
    ).toBe("https://server-v2.mayankxdev13.workers.dev");

    expect(
      mcpResourceURL({
        HYPERDRIVE: {} as Hyperdrive,
        BETTER_AUTH_URL: "https://server-v2.mayankxdev13.workers.dev/",
      }),
    ).toBe("https://server-v2.mayankxdev13.workers.dev/mcp");
  });

  test("falls back to localhost:8787 in development", () => {
    expect(mcpResourceURL({ HYPERDRIVE: {} as Hyperdrive })).toBe(
      "http://localhost:8787/mcp",
    );
  });
});

describe("MCP v2 authentication", () => {
  test("unauthenticated request returns 401 with RFC 9728 WWW-Authenticate header", async () => {
    const db = new FakeDb();
    const app = makeTestApp({
      ...useFakeDb(db),
      authenticateMcp: fakeAuthenticateMcp(),
    });

    const res = await mcpPost(
      app,
      { jsonrpc: "2.0", id: 1, method: "tools/list", params: {} },
      null,
    );

    expect(res.status).toBe(401);
    expect(res.headers.get("WWW-Authenticate")).toContain(
      "/.well-known/oauth-protected-resource/mcp",
    );
    const body = (await res.json()) as { error?: { code: number } };
    expect(body.error?.code).toBe(-32000);
  });

  test("@better-auth/mcp protected request handler issues RFC 9728 challenge when Authorization header is absent", async () => {
    const protectedHandler = createMcpProtectedRequestHandler(
      {
        issuer: "https://server-v2.mayankxdev13.workers.dev/api/auth",
        audience: "https://server-v2.mayankxdev13.workers.dev/mcp",
      },
      async () => new Response("ok"),
    );

    const res = await protectedHandler(
      new Request("https://server-v2.mayankxdev13.workers.dev/mcp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
      }),
    );

    expect(res.status).toBe(401);
    const wwwAuth = res.headers.get("WWW-Authenticate") ?? "";
    expect(wwwAuth).toContain("Bearer");
    expect(wwwAuth).toContain(
      "https://server-v2.mayankxdev13.workers.dev/.well-known/oauth-protected-resource/mcp",
    );
  });
});

describe("MCP v2 protocol and ledger tools", () => {
  for (const { scopes, blocked, args, count } of [
    {
      scopes: ["ledger:read"],
      blocked: "delete_customer",
      args: { customerId: CUSTOMER_ID },
      count: 8,
    },
    { scopes: ["ledger:write"], blocked: "list_customers", args: {}, count: 6 },
    {
      scopes: ["openid"],
      blocked: "delete_transaction",
      args: { transactionId: TX_ID },
      count: 0,
    },
  ]) {
    test(`${scopes} cannot invoke ${blocked} directly`, async () => {
      let accessedDb = false;
      const app = makeTestApp({
        authenticateMcp: fakeAuthenticateMcp(scopes),
        withDb: async () => {
          accessedDb = true;
          throw new Error("Unexpected database access");
        },
      });
      if (count) {
        const list = await parseMcpResponse(
          await mcpPost(app, {
            jsonrpc: "2.0",
            id: 1,
            method: "tools/list",
            params: {},
          }),
        );
        const tools = (list.result as { tools: { name: string }[] }).tools;
        expect(tools).toHaveLength(count);
        expect(tools.map((t) => t.name)).not.toContain(blocked);
      }
      const call = await parseMcpResponse(
        await mcpPost(app, {
          jsonrpc: "2.0",
          id: 2,
          method: "tools/call",
          params: { name: blocked, arguments: args },
        }),
      );
      expect(call.error).toBeDefined();
      expect(accessedDb).toBe(false);
    });
  }

  test("a write-only replay returns only the record id and success", async () => {
    const db = new FakeDb();
    db.queueSelect({
      id: CUSTOMER_ID,
      userId: testUser.id,
      name: "Private",
      phone: "9876543210",
    });
    const app = makeTestApp({
      ...useFakeDb(db),
      authenticateMcp: fakeAuthenticateMcp(["ledger:write"]),
    });
    const call = await parseMcpResponse(
      await mcpPost(app, {
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: {
          name: "create_customer",
          arguments: { id: CUSTOMER_ID, name: "Replay", phone: "123" },
        },
      }),
    );
    const result = call.result as { content: Array<{ text: string }> };
    expect(JSON.parse(result.content[0].text)).toEqual({
      id: CUSTOMER_ID,
      success: true,
    });
    expect(db.insertCalls).toBe(0);
  });

  test("initialize and tools/list expose all 14 Ledger-X v2 tools", async () => {
    const db = new FakeDb();
    const app = makeTestApp({
      ...useFakeDb(db),
      authenticateMcp: fakeAuthenticateMcp(),
    });

    const initRes = await mcpPost(app, {
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: "2025-03-26",
        capabilities: {},
        clientInfo: { name: "test-client", version: "1.0.0" },
      },
    });
    expect(initRes.status).toBe(200);
    expect(initRes.headers.get("Cache-Control")).toBe("no-store");
    const initBody = await parseMcpResponse(initRes);
    const initResult = initBody.result as {
      serverInfo?: { name: string; version: string };
    };
    expect(initResult.serverInfo?.name).toBe("ledger-x-v2");

    const listRes = await mcpPost(app, {
      jsonrpc: "2.0",
      id: 2,
      method: "tools/list",
      params: {},
    });
    expect(listRes.status).toBe(200);
    const listBody = await parseMcpResponse(listRes);
    const tools = (
      listBody.result as { tools: Array<{ name: string }> }
    ).tools.map((t) => t.name);

    expect(tools.sort()).toEqual([
      "create_customer",
      "create_transaction",
      "delete_customer",
      "delete_transaction",
      "get_collection_list",
      "get_customer",
      "get_customer_statement",
      "get_dashboard_analytics",
      "get_dashboard_metrics",
      "get_default_book",
      "list_customer_transactions",
      "list_customers",
      "update_customer",
      "update_transaction",
    ]);
  });

  test("list_customers computes outstanding balance and supports search filter", async () => {
    const db = new FakeDb();
    const now = new Date();
    db.queueSelect(
      {
        id: CUSTOMER_ID,
        userId: testUser.id,
        bookId: BOOK_ID,
        name: "Asha Kirana",
        phone: "9876543210",
        isSample: false,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      },
      {
        id: "44444444-4444-4444-8444-444444444444",
        userId: testUser.id,
        bookId: BOOK_ID,
        name: "Vikram Dairy",
        phone: "9999988888",
        isSample: false,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      },
    );
    db.queueSelect(
      { customerId: CUSTOMER_ID, amount: 1200, type: "credit", createdAt: now },
      { customerId: CUSTOMER_ID, amount: 450, type: "debit", createdAt: now },
    );

    const app = makeTestApp({
      ...useFakeDb(db),
      authenticateMcp: fakeAuthenticateMcp(),
    });

    const res = await mcpPost(app, {
      jsonrpc: "2.0",
      id: 3,
      method: "tools/call",
      params: { name: "list_customers", arguments: { search: "asha" } },
    });

    expect(res.status).toBe(200);
    const body = await parseMcpResponse(res);
    const result = body.result as {
      isError?: boolean;
      content: Array<{ text: string }>;
    };
    expect(result.isError).toBeUndefined();
    const parsed = JSON.parse(result.content[0].text) as {
      count: number;
      customers: Array<{ name: string; outstanding: number }>;
    };
    expect(parsed.count).toBe(1);
    expect(parsed.customers[0].name).toBe("Asha Kirana");
    expect(parsed.customers[0].outstanding).toBe(750);
  });

  test("create_customer inserts into default book and writes an audit log", async () => {
    const db = new FakeDb();
    const now = new Date();
    // ensureDefaultBook -> existing default book
    db.queueSelect({
      id: BOOK_ID,
      userId: testUser.id,
      name: "My Ledger",
      isDefault: true,
      createdAt: now,
      updatedAt: now,
    });
    // insert customer
    db.queueInsert({
      id: CUSTOMER_ID,
      userId: testUser.id,
      bookId: BOOK_ID,
      name: "Ramesh Hardware",
      phone: "9811122233",
      isSample: false,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    });
    // audit log insert
    db.queueInsert({ id: "audit-1" });

    const app = makeTestApp({
      ...useFakeDb(db),
      authenticateMcp: fakeAuthenticateMcp(),
    });

    const res = await mcpPost(app, {
      jsonrpc: "2.0",
      id: 4,
      method: "tools/call",
      params: {
        name: "create_customer",
        arguments: { name: "Ramesh Hardware", phone: "9811122233" },
      },
    });

    expect(res.status).toBe(200);
    const body = await parseMcpResponse(res);
    const result = body.result as {
      isError?: boolean;
      content: Array<{ text: string }>;
    };
    expect(result.isError).toBeUndefined();
    const created = JSON.parse(result.content[0].text) as {
      id: string;
      name: string;
    };
    expect(created.id).toBe(CUSTOMER_ID);
    expect(created.name).toBe("Ramesh Hardware");
    // 1 for customer + 1 for audit log
    expect(db.insertCalls).toBe(2);
  });

  test("create_transaction records payment and rejects missing customer cleanly", async () => {
    const db = new FakeDb();
    const now = new Date();
    // customer ownership lookup
    db.queueSelect({ id: CUSTOMER_ID, bookId: BOOK_ID });
    // insert transaction
    db.queueInsert({
      id: TX_ID,
      userId: testUser.id,
      bookId: BOOK_ID,
      customerId: CUSTOMER_ID,
      amount: 500,
      type: "debit",
      paymentMethod: "upi",
      note: "Settled via UPI",
      isSample: false,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    });
    // audit log insert
    db.queueInsert({ id: "audit-2" });

    const app = makeTestApp({
      ...useFakeDb(db),
      authenticateMcp: fakeAuthenticateMcp(),
    });

    const res = await mcpPost(app, {
      jsonrpc: "2.0",
      id: 5,
      method: "tools/call",
      params: {
        name: "create_transaction",
        arguments: {
          customerId: CUSTOMER_ID,
          amount: 500,
          type: "debit",
          paymentMethod: "upi",
          note: "Settled via UPI",
        },
      },
    });

    expect(res.status).toBe(200);
    const body = await parseMcpResponse(res);
    const result = body.result as {
      isError?: boolean;
      content: Array<{ text: string }>;
    };
    expect(result.isError).toBeUndefined();
    const tx = JSON.parse(result.content[0].text) as {
      id: string;
      amount: number;
      paymentMethod: string;
    };
    expect(tx.id).toBe(TX_ID);
    expect(tx.amount).toBe(500);
    expect(tx.paymentMethod).toBe("upi");

    // Missing customer returns tool error
    const missingRes = await mcpPost(app, {
      jsonrpc: "2.0",
      id: 6,
      method: "tools/call",
      params: {
        name: "create_transaction",
        arguments: {
          customerId: CUSTOMER_ID,
          amount: 100,
          type: "credit",
        },
      },
    });
    const missingBody = await parseMcpResponse(missingRes);
    const missingResult = missingBody.result as {
      isError?: boolean;
      content: Array<{ text: string }>;
    };
    expect(missingResult.isError).toBe(true);
    expect(missingResult.content[0].text).toContain("Customer not found");
  });

  test("get_collection_list respects the collection feature flag", async () => {
    const db = new FakeDb();
    queueFlags(db, { collection: false });

    const app = makeTestApp({
      ...useFakeDb(db),
      authenticateMcp: fakeAuthenticateMcp(),
    });

    const res = await mcpPost(app, {
      jsonrpc: "2.0",
      id: 7,
      method: "tools/call",
      params: { name: "get_collection_list", arguments: { sort: "amount" } },
    });

    const body = await parseMcpResponse(res);
    const result = body.result as {
      isError?: boolean;
      content: Array<{ text: string }>;
    };
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain("Collection is not available");
  });
});

describe("OAuth 2.1 MCP login & consent UI", () => {
  test("GET /oauth/login renders Google sign-in resuming /api/auth/oauth2/authorize", async () => {
    const app = makeTestApp();
    const res = await requestApp(
      app,
      "/oauth/login?client_id=claude-desktop&scope=openid%20ledger:read&prompt=login%20consent&max_age=0&sig=abc",
      {},
      { BETTER_AUTH_URL: "https://server-v2.mayankxdev13.workers.dev" },
    );

    expect(res.status).toBe(200);
    expect(res.headers.get("X-Frame-Options")).toBe("DENY");
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    const html = await res.text();
    expect(html).toContain("claude-desktop");
    expect(html).toContain("/api/auth/redirect/google?callbackURL=");
    expect(html).toContain(
      encodeURIComponent(
        "https://server-v2.mayankxdev13.workers.dev/api/auth/oauth2/authorize?client_id=claude-desktop&scope=openid+ledger%3Aread&prompt=consent&sig=abc",
      ),
    );
  });

  test("GET /oauth/consent escapes client_id and displays requested scopes", async () => {
    const app = makeTestApp();
    const res = await requestApp(
      app,
      "/oauth/consent?client_id=%3Cscript%3Ealert(1)%3C%2Fscript%3E&scope=ledger:read%20ledger:write",
    );

    expect(res.status).toBe(200);
    expect(res.headers.get("X-Frame-Options")).toBe("DENY");
    const html = await res.text();
    expect(html).not.toContain("<script>alert(1)</script>");
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(html).toContain("ledger:read");
    expect(html).toContain("ledger:write");
    expect(html).toContain("/api/auth/oauth2/consent");
  });
});
