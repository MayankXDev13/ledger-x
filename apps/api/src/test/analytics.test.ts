import { describe, expect, it } from "bun:test";
import { makeTestApp, requestApp } from "./helpers";

describe("dashboard analytics", () => {
  it("requires authentication", async () => {
    const response = await requestApp(makeTestApp(), "/dashboard/analytics");
    expect(response.status).toBe(401);
  });
});
