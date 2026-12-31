import { describe, expect, it } from "bun:test";
import {
  formatStatementPeriod,
  statementDateParam,
  statementPeriodError,
} from "./statements";

describe("statement filters", () => {
  it("keeps timestamp bounds exact and displays the dates from the link", () => {
    const start = "2026-01-01T00:00:00.000Z";
    const end = "2026-01-31T23:59:59.999Z";
    expect(statementDateParam(start)).toBe(start);
    expect(statementDateParam(end)).toBe(end);
    expect(formatStatementPeriod(start, end)).toBe("01 Jan 2026 – 31 Jan 2026");
  });

  it("uses UTC for timestamps without a zone and preserves explicit offsets", () => {
    const end = statementDateParam("2026-01-31T01:00:00");
    expect(end).toBe("2026-01-31T01:00:00Z");
    expect(statementPeriodError("2026-01-31", end)).toBeNull();
    const offsetEnd = "2026-01-31T01:00:00+05:30";
    expect(statementDateParam(offsetEnd)).toBe(offsetEnd);
    expect(statementPeriodError("2026-01-31", offsetEnd)).toBeTruthy();
  });

  it("rejects impossible dates without changing valid leap days", () => {
    expect(statementDateParam("2028-02-29")).toBe("2028-02-29");
    expect(statementDateParam("2026-02-29")).toBe("");
    expect(statementDateParam("invalid")).toBe("");
    expect(statementDateParam()).toBe("");
  });

  it("allows open bounds and includes the whole final day", () => {
    expect(statementPeriodError("", "2026-01-31")).toBeNull();
    expect(statementPeriodError("2026-01-01", "")).toBeNull();
    expect(statementPeriodError("2026-01-31T22:00:00Z", "2026-01-31")).toBeNull();
    expect(statementPeriodError("2026-02-01", "2026-01-31")).toBeTruthy();
  });
});
