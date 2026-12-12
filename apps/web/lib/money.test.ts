import { matchesEntry } from "./payments";
import { describe, expect, test } from "bun:test";
import { balanceTone, moneyPresentation, moneyTextClass, OVERDUE_AFTER_DAYS } from "./money";
import {
  formatBalance,
  formatCurrency,
  formatCompactCurrency,
  formatMonthLabel,
} from "./format";

describe("moneyPresentation", () => {
  test("credit given is neutral with a plus sign", () => {
    const result = moneyPresentation({ type: "credit" });
    expect(result.tone).toBe("credit");
    expect(result.sign).toBe("+");
    expect(result.label).toBe("Credit given");
    expect(moneyTextClass(result.tone)).toBe("text-foreground");
  });

  test("a payment received uses the positive tone with a minus sign", () => {
    const result = moneyPresentation({ type: "debit", paymentMethod: "cash" });
    expect(result.tone).toBe("paid");
    expect(result.sign).toBe("−");
    expect(result.label).toBe("Payment received");
    expect(moneyTextClass(result.tone)).toBe("text-positive");
  });

  test("a payment without a method stays a payment in history and search", () => {
    const payment = { type: "debit", paymentMethod: null } as const;
    expect(moneyPresentation(payment)).toEqual({ tone: "paid", sign: "−", label: "Payment received" });
    expect(matchesEntry(payment, " Payment ", "all")).toBe(true);
    expect(matchesEntry(payment, "", "credit")).toBe(false);
    expect(matchesEntry({ ...payment, paymentMethod: "upi" }, "UPI", "debit")).toBe(true);
    expect(matchesEntry({ ...payment, note: "Groceries" }, "grocer", "all")).toBe(true);
  });

  test("a payment stays a payment even when it is old", () => {
    expect(moneyPresentation({ type: "debit", paymentMethod: "upi", ageDays: 200 }).tone).toBe("paid");
  });
});

describe("balanceTone", () => {
  test("a current or 31-60 day age is neutral", () => {
    expect(balanceTone(null)).toBe("neutral");
    expect(balanceTone(undefined)).toBe("neutral");
    expect(balanceTone(12)).toBe("neutral");
    expect(balanceTone(OVERDUE_AFTER_DAYS)).toBe("neutral");
  });

  test("an overdue age (> 60 days) is danger", () => {
    expect(balanceTone(OVERDUE_AFTER_DAYS + 1)).toBe("danger");
    expect(balanceTone(66)).toBe("danger");
  });
});

describe("formatCurrency", () => {
  test("uses Indian digit grouping", () => {
    expect(formatCurrency(1234567)).toContain("12,34,567");
  });

  test("drops the sign so the caller controls direction", () => {
    expect(formatCurrency(-500)).toBe(formatCurrency(500));
  });
});

describe("formatBalance", () => {
  test("preserves minus sign for negative (advance/payable) balances", () => {
    expect(formatBalance(-500)).toBe(`−${formatCurrency(500)}`);
    expect(formatBalance(500)).toBe(formatCurrency(500));
    expect(formatBalance(0)).toBe(formatCurrency(0));
  });
});

describe("formatCompactCurrency", () => {
  test("abbreviates thousands and keeps rupees below a thousand", () => {
    expect(formatCompactCurrency(1500)).toBe("₹2k");
    expect(formatCompactCurrency(500)).toBe("₹500");
  });
});

describe("formatMonthLabel", () => {
  test("renders a short month label", () => {
    expect(formatMonthLabel("2026-01")).toBe("Jan 26");
  });
});
