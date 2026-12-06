import { describe, expect, it } from "bun:test";
import {
  FakeDb,
  authHeaders,
  fakeWithDb,
  makeTestApp,
  queueFlags,
  requestApp,
} from "./helpers";

const emptySettings = {
  userId: "user-1",
  upiId: null,
  payeeName: null,
  themePalette: null,
  logoVariant: null,
  onboardingCompletedAt: null,
  onboardingDismissedAt: null,
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  updatedAt: new Date("2026-01-01T00:00:00.000Z"),
};

function appWith(db: FakeDb) {
  return makeTestApp({ withDb: fakeWithDb(db) });
}

describe("user settings", () => {
  it("creates and returns an empty settings row on first read", async () => {
    const db = new FakeDb();
    queueFlags(db);
    db.queueSelect();
    db.queueInsert(emptySettings);

    const response = await requestApp(appWith(db), "/settings", {
      headers: authHeaders(),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      upiId: null,
      payeeName: null,
      themePalette: null,
      logoVariant: null,
      onboardingCompletedAt: null,
    });
  });

  it("saves a valid UPI ID", async () => {
    const db = new FakeDb();
    queueFlags(db);
    db.queueInsert(emptySettings);
    db.queueUpdate({
      ...emptySettings,
      upiId: "ramesh@okhdfcbank",
      payeeName: "Ramesh Kirana",
    });

    const response = await requestApp(appWith(db), "/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json", ...authHeaders() },
      body: JSON.stringify({
        upiId: "ramesh@okhdfcbank",
        payeeName: "Ramesh Kirana",
      }),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      upiId: "ramesh@okhdfcbank",
      payeeName: "Ramesh Kirana",
    });
  });

  it("rejects an invalid UPI ID", async () => {
    const db = new FakeDb();

    const response = await requestApp(appWith(db), "/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json", ...authHeaders() },
      body: JSON.stringify({ upiId: "not-a-vpa" }),
    });
    const body = (await response.json()) as { details?: Record<string, unknown> };

    expect(response.status).toBe(400);
    expect(body.details).toHaveProperty("upiId");
    expect(db.updateCalls).toBe(0);
  });

  it("clears the UPI ID when null is sent", async () => {
    const db = new FakeDb();
    queueFlags(db);
    db.queueInsert({ ...emptySettings, upiId: "ramesh@okhdfcbank" });
    db.queueUpdate({ ...emptySettings, upiId: null });

    const response = await requestApp(appWith(db), "/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json", ...authHeaders() },
      body: JSON.stringify({ upiId: null }),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ upiId: null });
  });

  it("records onboarding completion and dismissal", async () => {
    const db = new FakeDb();
    queueFlags(db);
    db.queueInsert(emptySettings);
    db.queueUpdate({
      ...emptySettings,
      onboardingCompletedAt: new Date(),
      onboardingDismissedAt: new Date(),
    });

    const response = await requestApp(appWith(db), "/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json", ...authHeaders() },
      body: JSON.stringify({
        onboardingCompleted: true,
        onboardingDismissed: true,
      }),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      onboardingCompletedAt: expect.anything(),
      onboardingDismissedAt: expect.anything(),
    });
  });

  it("saves valid theme palette and logo variant choices", async () => {
    const db = new FakeDb();
    queueFlags(db);
    db.queueInsert(emptySettings);
    db.queueUpdate({
      ...emptySettings,
      themePalette: "chai-slate",
      logoVariant: "rupee-seal",
    });

    const response = await requestApp(appWith(db), "/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json", ...authHeaders() },
      body: JSON.stringify({
        themePalette: "chai-slate",
        logoVariant: "rupee-seal",
      }),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      themePalette: "chai-slate",
      logoVariant: "rupee-seal",
    });
  });

  it("rejects unknown theme palette or logo variant values", async () => {
    const db = new FakeDb();

    const response = await requestApp(appWith(db), "/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json", ...authHeaders() },
      body: JSON.stringify({
        themePalette: "neon-pink",
        logoVariant: "comic-sans",
      }),
    });
    const body = (await response.json()) as { details?: Record<string, unknown> };

    expect(response.status).toBe(400);
    expect(body.details).toHaveProperty("themePalette");
    expect(body.details).toHaveProperty("logoVariant");
    expect(db.updateCalls).toBe(0);
  });

  it("clears theme palette and logo variant when null is sent", async () => {
    const db = new FakeDb();
    queueFlags(db);
    db.queueInsert({
      ...emptySettings,
      themePalette: "midnight-ink",
      logoVariant: "tally-cross",
    });
    db.queueUpdate({ ...emptySettings, themePalette: null, logoVariant: null });

    const response = await requestApp(appWith(db), "/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json", ...authHeaders() },
      body: JSON.stringify({ themePalette: null, logoVariant: null }),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      themePalette: null,
      logoVariant: null,
    });
  });

  it("requires authentication", async () => {
    const response = await requestApp(makeTestApp(), "/settings");
    expect(response.status).toBe(401);
  });
});

describe("the UPI configuration behind its flag", () => {
  it("withholds the UPI ID and payee name while the flag is disabled", async () => {
    const db = new FakeDb();
    queueFlags(db, { upi_collection: false });
    db.queueInsert({
      ...emptySettings,
      upiId: "ramesh@okhdfcbank",
      payeeName: "Ramesh Kirana",
    });

    const response = await requestApp(appWith(db), "/settings", {
      headers: authHeaders(),
    });
    const body = (await response.json()) as {
      upiId: string | null;
      payeeName: string | null;
      onboardingCompletedAt: Date | null;
    };

    expect(response.status).toBe(200);
    expect(body.upiId).toBeNull();
    expect(body.payeeName).toBeNull();
    expect(body.onboardingCompletedAt).toBeNull();
  });

  it("refuses a write to the UPI configuration while the flag is disabled", async () => {
    const db = new FakeDb();
    queueFlags(db, { upi_collection: false });

    const response = await requestApp(appWith(db), "/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json", ...authHeaders() },
      body: JSON.stringify({ upiId: "ramesh@okhdfcbank" }),
    });
    const body = (await response.json()) as { error?: string };

    expect(response.status).toBe(403);
    expect(body.error).toBe("UPI collections are not available");
    expect(db.updateCalls).toBe(0);
  });

  it("still accepts the onboarding state while the flag is disabled", async () => {
    const db = new FakeDb();
    queueFlags(db, { upi_collection: false });
    db.queueInsert(emptySettings);
    db.queueUpdate({
      ...emptySettings,
      onboardingCompletedAt: new Date(),
    });

    const response = await requestApp(appWith(db), "/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json", ...authHeaders() },
      body: JSON.stringify({ onboardingCompleted: true }),
    });

    expect(response.status).toBe(200);
  });

  it("still accepts theme and logo updates while the UPI flag is disabled", async () => {
    const db = new FakeDb();
    queueFlags(db, { upi_collection: false });
    db.queueInsert(emptySettings);
    db.queueUpdate({
      ...emptySettings,
      themePalette: "kisan-brass",
      logoVariant: "flow-balance",
    });

    const response = await requestApp(appWith(db), "/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json", ...authHeaders() },
      body: JSON.stringify({
        themePalette: "kisan-brass",
        logoVariant: "flow-balance",
      }),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      themePalette: "kisan-brass",
      logoVariant: "flow-balance",
    });
  });
});
