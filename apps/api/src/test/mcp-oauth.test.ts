import { expect, test } from "bun:test";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { createHash } from "node:crypto";
import { readdir } from "node:fs/promises";
import { createWithDb, type Db } from "../db";
import * as schema from "../db/schema";
import { makeTestApp, requestApp } from "./helpers";

test("MCP discovery, loopback registration, consent, PKCE and read-only access", async () => {
  const pg = new PGlite();
  try {
    const dir = import.meta.dir + "/../../drizzle";
    for (const file of (await readdir(dir))
      .filter((f) => f.endsWith(".sql"))
      .sort()) {
      await pg.exec(await Bun.file(dir + "/" + file).text());
    }
    const db = drizzle(pg, { schema });
    const connections: string[] = [];
    const app = makeTestApp({
      withDb: createWithDb(
        (url) => {
          connections.push(url);
          return { connect: async () => {}, end: async () => {} };
        },
        () => db as unknown as Db,
      ),
    });
    const origin = "http://localhost:8787";
    const env = {
      HYPERDRIVE: { connectionString: "postgres://default/db" } as Hyperdrive,
      HYPERDRIVE_UNCACHED: { connectionString: "postgres://fresh/db" } as Hyperdrive,
      BETTER_AUTH_URL: origin,
      BETTER_AUTH_SECRET: "0123456789abcdef".repeat(4),
      GOOGLE_CLIENT_ID: "test-client-id",
      GOOGLE_CLIENT_SECRET: "test-client-secret",
    };
    const request = (path: string, init?: RequestInit) =>
      requestApp(app, new URL(path, origin).href, init, env);

    const resource = origin + "/mcp";
    const issuer = origin + "/api/auth";
    const challenge = await request("/mcp", { method: "POST" });
    expect(challenge.status).toBe(401);
    expect(challenge.headers.get("www-authenticate")).toContain(
      "/.well-known/oauth-protected-resource/mcp",
    );
    const metadata = await request("/.well-known/oauth-protected-resource/mcp");
    expect(await metadata.json()).toMatchObject({
      resource,
      authorization_servers: [issuer],
    });
    for (const path of [
      "/.well-known/oauth-authorization-server/api/auth",
      "/api/auth/.well-known/openid-configuration",
    ]) {
      const res = await request(path);
      expect(await res.json()).toMatchObject({
        issuer,
        registration_endpoint: issuer + "/oauth2/register",
        token_endpoint: issuer + "/oauth2/token",
      });
    }

    const redirect_uri = "http://127.0.0.1:45678/callback";
    const registered = await request("/api/auth/oauth2/register", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        client_name: "Ledger test",
        redirect_uris: [redirect_uri],
        token_endpoint_auth_method: "none",
        grant_types: ["authorization_code"],
        response_types: ["code"],
      }),
    });
    const client = (await registered.json()) as { client_id: string };
    expect(client.client_id).toBeString();
    const verifier = "v".repeat(64);
    const params = new URLSearchParams({
      client_id: client.client_id,
      resource,
      redirect_uri,
      response_type: "code",
      scope: "ledger:read",
      state: "test-state",
      code_challenge_method: "S256",
      code_challenge: createHash("sha256").update(verifier).digest("base64url"),
      prompt: "login consent",
    });
    const start = await request("/api/auth/oauth2/authorize?" + params);
    const login = start.headers.get("location")!;
    expect(login).toContain("/oauth/login?");
    const page = await (await request(login)).text();
    const google = new URL(
      page.match(/href="([^"]+redirect\/google[^"]+)"/)![1],
      origin,
    );
    const resume = google.searchParams.get("callbackURL")!;

    // Stand in for Google's external sign-in only. Better Auth still resolves
    // the stored session and signs and verifies the actual OAuth access token.
    const userId = "test-owner";
    await db
      .insert(schema.user)
      .values({ id: userId, email: "owner@example.org", name: "Owner" });
    const token = crypto.randomUUID();
    await db.insert(schema.session).values({
      id: crypto.randomUUID(),
      userId,
      token,
      expiresAt: new Date(Date.now() + 3600_000),
    });
    const session = { Authorization: "Bearer " + token };
    const authorized = await request(resume, { headers: session });
    const consent = authorized.headers.get("location")!;
    expect(consent).toContain("/oauth/consent?");
    const decision = await request("/api/auth/oauth2/consent", {
      method: "POST",
      headers: { ...session, origin, "content-type": "application/json" },
      body: JSON.stringify({
        accept: true,
        oauth_query: new URL(consent, origin).search.slice(1),
      }),
    });
    const redirect = (await decision.json()) as { url: string };
    expect(redirect.url).toStartWith(redirect_uri);
    const code = new URL(redirect.url).searchParams.get("code")!;
    const exchange = await request("/api/auth/oauth2/token", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        code_verifier: verifier,
        client_id: client.client_id,
        resource,
        redirect_uri,
      }),
    });
    const grant = (await exchange.json()) as { access_token: string };
    expect(grant.access_token).toBeString();
    expect(grant).toMatchObject({ scope: "ledger:read" });
    const rpc = (bearer: string, method: string, params = {}) =>
      request("/mcp", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + bearer,
          "content-type": "application/json",
          accept: "application/json, text/event-stream",
        },
        body: JSON.stringify({ id: 1, jsonrpc: "2.0", method, params }),
      });
    expect((await rpc(token, "tools/list")).status).toBe(401);
    const tools = await rpc(grant.access_token, "tools/list");
    expect(tools.status).toBe(200);
    const body = await tools.text();
    expect(body).toContain("list_customers");
    expect(body).not.toContain("delete_customer");

    // Discovery, registration, immediate authorization, token exchange and
    // verification all use the fresh connection. Tool data keeps the default.
    expect(new Set(connections)).toEqual(new Set(["postgres://fresh/db"]));
    connections.length = 0;
    const book = await rpc(grant.access_token, "tools/call", {
      name: "get_default_book",
      arguments: {},
    });
    expect(book.status).toBe(200);
    expect(await book.text()).toContain('"result"');
    expect(connections).toEqual(["postgres://fresh/db", "postgres://default/db"]);
  } finally {
    await pg.close();
  }
}, 30000);
