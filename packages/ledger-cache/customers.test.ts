import { describe, expect, it } from "bun:test";
import { balanceAfterEntry, balanceStatus, customerMatcher } from "./customers";

describe("customer lookup", () => {
  const customer = { name: "Sunita Devi", phone: "+91 98765-43210" };

  it("finds formatted numbers, partial names and Devanagari names", () => {
    for (const query of ["9876543210", "+91 (98765)", "432-10", "   suNita   de ", " "]) {
      expect(customerMatcher(query)(customer)).toBe(true);
    }
    expect(customerMatcher("फूल")({ ...customer, name: "फूल विक्रेता" })).toBe(true);
    for (const query of ["nobody", "other 3210", "-", "+", "9876543211"]) {
      expect(customerMatcher(query)(customer)).toBe(false);
    }
  });

  it("does not treat unavailable balances as settled", () => {
    expect(balanceStatus(undefined)).toBeUndefined();
    expect(balanceStatus(NaN)).toBeUndefined();
    expect(balanceStatus(0)).toBe("Settled");
    expect(balanceStatus(10)).toBe("Due");
    expect(balanceStatus(-10)).toBe("Advance");
  });
});

describe("entry preview", () => {
  it("handles partial, full and excess payments and using an advance", () => {
    expect(balanceAfterEntry(500, "debit", 300)).toBe(200);
    expect(balanceAfterEntry(500, "debit", 500)).toBe(0);
    expect(balanceAfterEntry(500, "debit", 600)).toBe(-100);
    expect(balanceAfterEntry(-100, "credit", 300)).toBe(200);
  });

  it("withholds misleading previews", () => {
    expect(balanceAfterEntry(undefined, "credit", 10)).toBeUndefined();
    for (const amount of [NaN, 0, -1, 1.1, Number.MAX_SAFE_INTEGER]) {
      expect(balanceAfterEntry(1, "credit", amount)).toBeUndefined();
    }
  });
});
