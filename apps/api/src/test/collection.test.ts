import { describe, expect, it } from "bun:test";
import {
  FakeDb,
  authHeaders,
  fakeWithDb,
  makeTestApp,
  queueFlags,
  requestApp,
} from "./helpers";

function appWith(db: FakeDb) {
  return makeTestApp({ withDb: fakeWithDb(db) });
}

describe("collection view", () => {
  it("rejects an unknown sort option", async () => {
    const response = await requestApp(
      makeTestApp(),
      "/collection?sort=name",
      { headers: authHeaders() },
    );

    expect(response.status).toBe(400);
  });

  it("is unavailable while the collection flag is disabled", async () => {
    const db = new FakeDb();
    queueFlags(db, { collection: false });

    const response = await requestApp(appWith(db), "/collection", {
      headers: authHeaders(),
    });
    const body = (await response.json()) as { error?: string };

    expect(response.status).toBe(404);
    expect(body.error).toBe("Collection is not available");
  });

  it("requires authentication", async () => {
    const response = await requestApp(makeTestApp(), "/collection");
    expect(response.status).toBe(401);
  });
});
