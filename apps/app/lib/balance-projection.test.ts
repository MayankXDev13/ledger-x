import { expect, test } from "bun:test";
import { collectionRows, projectBalances } from "./balance-projection";
import { buildUpiUri } from "./upi";

const customer = { id: "a", name: "A", phone: "9876543210" };
const entry = { customerId: "a", type: "credit", pending: true, id: "tx", amount: 200 } as const;
const advance = { a: { outstanding: -500, ageDays: null } };

for (const amount of [200, 500, 700]) {
  test(`₹500 advance plus ₹${amount} queued credit`, () => {
    const tx = { ...entry, amount };
    const result = projectBalances(advance, [], [tx, tx]);
    const rows = collectionRows([], result, [customer], "amount");
    expect(result.totals?.net).toBe(amount - 500);
    expect(result.totals?.collect).toBe(Math.max(0, amount - 500));
    expect(rows.length).toBe(amount > 500 ? 1 : 0);
    if (rows.length) {
      const uri = buildUpiUri({
        upiId: "demo@example",
        payeeName: "Shop",
        amount: rows[0].outstanding,
      });
      expect(new URL(uri).searchParams.get("am")).toBe("200.00");
    }
    const synced = projectBalances(result.balances, [], [{ ...tx, pending: false }]);
    expect(synced.totals).toEqual(result.totals);
  });
}

test("a payment never offsets another customer's debt", () => {
  const result = projectBalances(
    {
      a: { outstanding: 0, ageDays: null },
      b: { outstanding: 700, ageDays: 4 },
    },
    [],
    [{ ...entry, type: "debit" }],
  );
  expect(result.totals).toEqual({ net: 500, collect: 700, advances: 200 });
});

test("missing opening balances suppress the QR, even with a stale collection row", () => {
  const result = projectBalances({}, [], [entry]);
  expect(result.totals).toBeNull();
  expect(result.unknown.has("a")).toBe(true);
  const stale = {
    ...customer,
    customerId: "a",
    outstanding: 25,
    ageDays: 1,
    oldestUnpaidCreditAt: null,
  };
  expect(collectionRows([stale], result, [customer], "age")).toEqual([]);
  expect(projectBalances(undefined, [], []).totals).toBeNull();
  expect(projectBalances({}, [customer], [entry]).totals?.collect).toBe(200);
});

test("zero or negative net balance leaves other customers' debts collectible", () => {
  for (const paid of [700, 900]) {
    const result = projectBalances({
      a: { outstanding: -paid, ageDays: null },
      b: { outstanding: 700, ageDays: 4 },
    }, [], []);
    expect(result.totals).toEqual({ net: 700 - paid, collect: 700, advances: paid });
  }
});

test("an invalid opening balance cannot yield a pending collection request", () => {
  const result = projectBalances({ a: { outstanding: NaN, ageDays: null } }, [], [entry]);
  expect(result.totals).toBeNull();
  expect(collectionRows([], result, [customer], "amount")).toEqual([]);
});
