import { describe, expect, it } from "bun:test";
import { isUniqueViolation } from "../lib/errors";
import { FakeDb, authHeaders, fakeWithDb, makeTestApp, requestApp } from "./helpers";

describe("error envelope", () => {
  it("returns field details for a validation failure", async () => {
    const response = await requestApp(makeTestApp(), "/customers", {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({ name: "" }),
    });

    expect(response.status).toBe(400);
    const body = (await response.json()) as {
      error?: string;
      details?: Record<string, unknown>;
    };
    expect(body.error).toBe("Validation failed");
    expect(body.details).toHaveProperty("name");
    expect(body.details).toHaveProperty("phone");
  });

  it("surfaces root-level form errors for invalid JSON bodies (L3)", async () => {
    const response = await requestApp(makeTestApp(), "/customers", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders() },
      body: "{not-valid-json",
    });

    expect(response.status).toBe(400);
    const body = (await response.json()) as {
      error?: string;
      details?: Record<string, string[]>;
    };
    expect(body.error).toBe("Validation failed");
    expect(body.details?._form?.[0]).toContain("valid JSON");
  });

  it("returns JSON 404 for an unknown route", async () => {
    const response = await requestApp(makeTestApp(), "/not-a-route");

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "Not found" });
  });

  it("returns the envelope for a missing resource", async () => {
    const db = new FakeDb();
    db.queueSelect();

    const response = await requestApp(
      makeTestApp({ withDb: fakeWithDb(db) }),
      "/customers/11111111-1111-4111-8111-111111111111",
      { headers: authHeaders() },
    );

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "Customer not found" });
  });

  it("contains an unexpected failure without leaking details", async () => {
    const app = makeTestApp();
    app.get("/boom", () => {
      throw new Error("postgres://user:password@secret/db");
    });

    const response = await requestApp(app, "/boom");
    const text = await response.text();

    expect(response.status).toBe(500);
    expect(JSON.parse(text)).toEqual({ error: "Internal server error" });
    expect(text).not.toContain("postgres://");
    expect(text).not.toContain("password");
  });

  it("detects Postgres unique violation both directly and inside DrizzleQueryError.cause (H1)", () => {
    expect(isUniqueViolation({ code: "23505" })).toBe(true);
    expect(
      isUniqueViolation(
        Object.assign(new Error("Failed query"), { cause: { code: "23505" } }),
      ),
    ).toBe(true);
    expect(isUniqueViolation({ cause: { code: "22P02" } })).toBe(false);
    expect(isUniqueViolation(null)).toBe(false);
  });

  it("rejects non-UUID path and query IDs with 400 (H6)", async () => {
    for (const url of [
      "/customers/not-a-uuid",
      "/transactions/not-a-uuid",
      "/transactions/customers/not-a-uuid/transactions",
      "/statements/customers/not-a-uuid",
      "/exports/transactions.csv?customerId=not-a-uuid",
    ]) {
      const response = await requestApp(makeTestApp(), url, {
        headers: authHeaders(),
      });
      expect(response.status).toBe(400);
    }
  });
});
