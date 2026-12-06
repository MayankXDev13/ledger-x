import { describe, expect, it } from "bun:test";
import {
  FakeDb,
  authHeaders,
  fakeWithDb,
  makeTestApp,
  requestApp,
} from "./helpers";

describe("audit logs", () => {
  it("requires authentication", async () => {
    const response = await requestApp(makeTestApp(), "/audit-logs");

    expect(response.status).toBe(401);
  });

  it("lists the caller's own entries", async () => {
    const db = new FakeDb();
    db.queueSelect({
      id: "audit-1",
      actorUserId: "user-1",
      action: "customer.create",
      entityType: "customer",
      entityId: "customer-1",
    });

    const response = await requestApp(
      makeTestApp({ withDb: fakeWithDb(db) }),
      "/audit-logs",
      { headers: authHeaders() },
    );

    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      data: unknown[];
      page: number;
    };
    expect(body.data).toHaveLength(1);
    expect(body.page).toBe(1);
  });

  it("hides another user's entry", async () => {
    const auditId = "33333333-3333-4333-8333-333333333333";
    const db = new FakeDb();
    db.queueSelect({
      id: auditId,
      actorUserId: "user-2",
      action: "customer.create",
      entityType: "customer",
      entityId: "customer-9",
    });

    const response = await requestApp(
      makeTestApp({ withDb: fakeWithDb(db) }),
      `/audit-logs/${auditId}`,
      { headers: authHeaders() },
    );

    expect(response.status).toBe(404);
  });

  it("rejects invalid from/to dates and non-UUID ids with 400", async () => {
    const badDate = await requestApp(
      makeTestApp(),
      "/audit-logs?from=not-a-date",
      { headers: authHeaders() },
    );
    expect(badDate.status).toBe(400);

    const reversed = await requestApp(
      makeTestApp(),
      "/audit-logs?from=2026-03-01&to=2026-01-01",
      { headers: authHeaders() },
    );
    expect(reversed.status).toBe(400);

    const badId = await requestApp(makeTestApp(), "/audit-logs/not-a-uuid", {
      headers: authHeaders(),
    });
    expect(badId.status).toBe(400);
  });

  it("creates no audit entry on reads", async () => {
    const db = new FakeDb();
    db.queueSelect();

    await requestApp(
      makeTestApp({ withDb: fakeWithDb(db) }),
      "/customers",
      { headers: authHeaders() },
    );

    expect(db.insertCalls).toBe(0);
  });
});
