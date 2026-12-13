export type AgingBucketId = "0-30" | "31-60" | "60+";

export interface SampleCustomer {
  id: string;
  name: string;
  /** Primary display status on the closing tape row. */
  activityType: "overdue" | "aging" | "payment" | "credit";
  /** Latest signed activity amount shown for payment/credit rows. */
  latestAmount: number;
  /** Outstanding receivable balance in whole INR. */
  balance: number;
  /** Age in days of the oldest unpaid FIFO credit. */
  ageDays: number;
  /** Latest entry subtitle for payment/credit activity. */
  latestNote: string;
  /** Payment method when latest activity is a payment. */
  method?: "UPI" | "Cash" | "Other";
}

export interface SampleStatementEntry {
  id: string;
  date: string;
  label: string;
  type: "credit" | "payment";
  method?: "UPI" | "Cash";
  amount: number;
  balanceAfter: number;
}

export interface MonthlyFlowPoint {
  month: string;
  credit: number;
  paid: number;
}

export interface OfflineQueueItem {
  id: string;
  customer: string;
  type: "credit" | "payment";
  method?: "Cash" | "UPI";
  amount: number;
  capturedAt: string;
}

export const SAMPLE_SHOP_NAME = "Shree Ganesh Kirana";
export const SAMPLE_SHOP_UPI = "shreeganesh@upi";
export const ANDROID_RELEASES_URL =
  "https://github.com/MayankXDev13/ledger-x/releases";

/**
 * Mathematically reconciled sample khata:
 *   0-30 days: ₹11,400 + ₹11,000 = ₹22,400
 *  31-60 days: ₹12,050
 *    60+ days: ₹14,200
 *       Total: ₹48,650 across 4 active customers
 */
export const INITIAL_SAMPLE_CUSTOMERS: readonly SampleCustomer[] = [
  {
    id: "meena-traders",
    name: "Meena Traders",
    activityType: "overdue",
    latestAmount: 14200,
    balance: 14200,
    ageDays: 64,
    latestNote: "Wholesale groceries bill",
  },
  {
    id: "rajesh-hardware",
    name: "राजेश हार्डवेयर",
    activityType: "aging",
    latestAmount: 11400,
    balance: 11400,
    ageDays: 18,
    latestNote: "Paint & fasteners credit",
  },
  {
    id: "suresh-kirana",
    name: "Suresh Kirana",
    activityType: "payment",
    latestAmount: 4500,
    balance: 12050,
    ageDays: 41,
    latestNote: "Paid via UPI",
    method: "UPI",
  },
  {
    id: "priya-bakery",
    name: "प्रिया बेकरी",
    activityType: "credit",
    latestAmount: 2850,
    balance: 11000,
    ageDays: 6,
    latestNote: "Credit given",
  },
];

export function bucketForAge(ageDays: number): AgingBucketId {
  if (ageDays >= 60) return "60+";
  if (ageDays >= 31) return "31-60";
  return "0-30";
}

export function computeAgingBuckets(customers: readonly SampleCustomer[]) {
  let fresh = 0;
  let warn = 0;
  let overdue = 0;

  for (const c of customers) {
    if (c.balance <= 0) continue;
    const bucket = bucketForAge(c.ageDays);
    if (bucket === "60+") overdue += c.balance;
    else if (bucket === "31-60") warn += c.balance;
    else fresh += c.balance;
  }

  return {
    fresh,
    warn,
    overdue,
    total: fresh + warn + overdue,
  };
}

export type StatementPeriod = "30d" | "90d" | "all";

export const SAMPLE_STATEMENTS: Record<
  StatementPeriod,
  {
    rangeLabel: string;
    openingBalance: number;
    entries: readonly SampleStatementEntry[];
  }
> = {
  "30d": {
    rangeLabel: "14 Nov – 13 Dec 2026",
    openingBalance: 11800,
    entries: [
      {
        id: "st-1",
        date: "19 Nov",
        label: "Credit given · Atta & oil sacks",
        type: "credit",
        amount: 5400,
        balanceAfter: 17200,
      },
      {
        id: "st-2",
        date: "27 Nov",
        label: "Payment received",
        type: "payment",
        method: "UPI",
        amount: 4500,
        balanceAfter: 12700,
      },
      {
        id: "st-3",
        date: "06 Dec",
        label: "Credit given · Sugar 25kg",
        type: "credit",
        amount: 1500,
        balanceAfter: 14200,
      },
    ],
  },
  "90d": {
    rangeLabel: "15 Sep – 13 Dec 2026",
    openingBalance: 4200,
    entries: [
      {
        id: "st-90-1",
        date: "10 Oct",
        label: "Credit given · Festive stock",
        type: "credit",
        amount: 14200,
        balanceAfter: 18400,
      },
      {
        id: "st-90-2",
        date: "24 Oct",
        label: "Payment received",
        type: "payment",
        method: "Cash",
        amount: 6600,
        balanceAfter: 11800,
      },
      {
        id: "st-90-3",
        date: "19 Nov",
        label: "Credit given · Atta & oil sacks",
        type: "credit",
        amount: 5400,
        balanceAfter: 17200,
      },
      {
        id: "st-90-4",
        date: "27 Nov",
        label: "Payment received",
        type: "payment",
        method: "UPI",
        amount: 4500,
        balanceAfter: 12700,
      },
      {
        id: "st-90-5",
        date: "06 Dec",
        label: "Credit given · Sugar 25kg",
        type: "credit",
        amount: 1500,
        balanceAfter: 14200,
      },
    ],
  },
  all: {
    rangeLabel: "01 Apr – 13 Dec 2026",
    openingBalance: 0,
    entries: [
      {
        id: "st-all-1",
        date: "12 Jun",
        label: "Credit given · Opening monsoon stock",
        type: "credit",
        amount: 19200,
        balanceAfter: 19200,
      },
      {
        id: "st-all-2",
        date: "03 Aug",
        label: "Payment received",
        type: "payment",
        method: "UPI",
        amount: 15000,
        balanceAfter: 4200,
      },
      {
        id: "st-all-3",
        date: "10 Oct",
        label: "Credit given · Festive stock",
        type: "credit",
        amount: 14200,
        balanceAfter: 18400,
      },
      {
        id: "st-all-4",
        date: "27 Nov",
        label: "Payment received",
        type: "payment",
        method: "UPI",
        amount: 5700,
        balanceAfter: 12700,
      },
      {
        id: "st-all-5",
        date: "06 Dec",
        label: "Credit given · Sugar 25kg",
        type: "credit",
        amount: 1500,
        balanceAfter: 14200,
      },
    ],
  },
};

export const SAMPLE_MONTHLY_FLOW: readonly MonthlyFlowPoint[] = [
  { month: "Jul", credit: 32400, paid: 28100 },
  { month: "Aug", credit: 36800, paid: 31200 },
  { month: "Sep", credit: 34100, paid: 29400 },
  { month: "Oct", credit: 44600, paid: 31850 },
  { month: "Nov", credit: 38200, paid: 27400 },
  { month: "Dec", credit: 32300, paid: 21800 },
];

export const INITIAL_OFFLINE_QUEUE: readonly OfflineQueueItem[] = [
  {
    id: "oq-1",
    customer: "प्रिया बेकरी",
    type: "credit",
    amount: 850,
    capturedAt: "10:14 AM",
  },
  {
    id: "oq-2",
    customer: "Suresh Kirana",
    type: "payment",
    method: "Cash",
    amount: 1200,
    capturedAt: "10:28 AM",
  },
];

export const EXPORT_ARTIFACTS = [
  {
    title: "Customer directory CSV",
    file: "customers.csv",
    scope: "Active customer names, phone numbers, and current balances",
    format: "UTF-8 CSV",
  },
  {
    title: "Full transaction history CSV",
    file: "transactions.csv",
    scope: "Chronological credit & payment rows with Cash/UPI/Other method",
    format: "UTF-8 CSV",
  },
  {
    title: "Complete JSON shop archive",
    file: "ledger-archive.json",
    scope: "Structured shop backup (sample rows excluded automatically)",
    format: "JSON",
  },
  {
    title: "Self-serve account deletion",
    file: "DELETE /account",
    scope: "Close your account anytime with append-only audit retention",
    format: "Immediate",
  },
] as const;

export const MCP_TOOLS = [
  {
    name: "list_customers",
    scope: "ledger:read",
    summary: "Active balances and FIFO unpaid age in days",
  },
  {
    name: "get_collection_list",
    scope: "ledger:read",
    summary: "Receivables sorted by amount or oldest unpaid",
  },
  {
    name: "get_customer_statement",
    scope: "ledger:read",
    summary: "Opening balance, running entries, closing balance",
  },
  {
    name: "create_transaction",
    scope: "ledger:write",
    summary: "Idempotent credit or payment write with audit log",
  },
] as const;
