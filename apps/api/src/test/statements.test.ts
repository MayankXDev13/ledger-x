import { describe, expect, it } from "bun:test";
import { authHeaders, makeTestApp, requestApp } from "./helpers";

const customerId = "11111111-1111-4111-8111-111111111111";
const path = `/statements/customers/${customerId}`;

describe("customer statements", () => {
  it("rejects an invalid date range", async () => {
    const response = await requestApp(
      makeTestApp(),
      `${path}?start=2026-03-01&end=2026-01-01`,
      { headers: authHeaders() },
    );

    expect(response.status).toBe(400);
  });
});
