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
