export type UpiConfig = {
  upiId: string;
  payeeName: string;
};

export type UpiRequest = UpiConfig & {
  /** Optional amount in whole currency units (rupees); omitted for shop-wide QRs. */
  amount?: number;
  note?: string;
};

/**
 * Builds a standard UPI intent URI. The amount (when positive) is always two
 * decimals in rupees; shop-wide QRs omit `am` so the customer enters their own
 * amount.
 */
export function buildUpiUri({ upiId, payeeName, amount, note }: UpiRequest): string {
  const parts = [
    `pa=${encodeURIComponent(upiId)}`,
    `pn=${encodeURIComponent(payeeName)}`,
  ];

  if (typeof amount === "number" && Number.isFinite(amount) && amount > 0) {
    parts.push(`am=${amount.toFixed(2)}`);
  }

  parts.push("cu=INR");

  if (note) parts.push(`tn=${encodeURIComponent(note)}`);

  return `upi://pay?${parts.join("&")}`;
}

/** The QR payload is the intent URI; scanning it opens the same request. */
export function buildUpiQrPayload(request: UpiRequest): string {
  return buildUpiUri(request);
}

export function isValidUpiId(value: string): boolean {
  return /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64}$/.test(value);
}
