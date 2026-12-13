export const balanceFilters = ["All", "Due", "Advance", "Settled"] as const;
export type BalanceFilter = (typeof balanceFilters)[number];

export function balanceStatus(outstanding: number | undefined) {
  if (outstanding === undefined || !Number.isFinite(outstanding)) return undefined;
  return outstanding > 0 ? "Due" : outstanding < 0 ? "Advance" : "Settled";
}

// A phone may have been saved with a country prefix, spaces or dashes.
// Never turn an arbitrary name query into an empty phone match.
export function customerMatcher(search: string) {
  const query = search.trim().toLowerCase().replace(/\s+/g, " ");
  const digits = /^[+()\d\s-]+$/.test(query) ? query.replace(/\D/g, "") : "";
  return ({ name, phone }: { name: string; phone: string }) =>
    !query ||
    name.toLowerCase().replace(/\s+/g, " ").includes(query) ||
    (!!digits && phone.replace(/\D/g, "").includes(digits));
}

export function balanceAfterEntry(
  current: number | undefined,
  type: "credit" | "debit",
  amount: number,
) {
  if (
    current === undefined ||
    !Number.isSafeInteger(current) ||
    !Number.isSafeInteger(amount) ||
    amount <= 0
  )
    return undefined;
  const next = current + (type === "credit" ? amount : -amount);
  return Number.isSafeInteger(next) ? next : undefined;
}
