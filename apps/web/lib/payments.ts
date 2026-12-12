import type { PaymentMethod } from "./api";

export const paymentMethodLabels: Record<PaymentMethod, string> = {
  cash: "Cash",
  upi: "UPI",
  other: "Other",
};

/** Human-readable label for a stored payment method, or null when unset. */
export function paymentMethodLabel(
  method?: PaymentMethod | null,
): string | null {
  return method ? paymentMethodLabels[method] : null;
}

/** The payment method is optional. All debits reduce what the customer owes. */
export function isPaymentEntry(transaction: {
  type: "credit" | "debit";
  paymentMethod?: PaymentMethod | null;
}): boolean {
  return transaction.type === "debit";
}

export function matchesEntry(
  entry: { type: "credit" | "debit"; paymentMethod?: PaymentMethod | null; note?: string },
  query: string,
  filter: "all" | "credit" | "debit",
): boolean {
  if (filter !== "all" && entry.type !== filter) return false;
  const label = isPaymentEntry(entry) ? "payment received debit" : "credit given";
  const text = [label, entry.paymentMethod, entry.note].join(" ").toLowerCase();
  return text.includes(query.trim().toLowerCase());
}
