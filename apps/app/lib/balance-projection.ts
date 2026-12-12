import { summarizeBalances } from "@ledger-x/ledger-cache";
import type { CollectionRow, Customer } from "./api";
import type { PendingCustomer, QueuedEntry } from "./queue-core";

type Balance = { outstanding: number; ageDays: number | null };
type Entry = Pick<QueuedEntry, "id" | "customerId" | "pending" | "amount" | "type">;

// Only a newly created local customer is known to start at zero.
// Collection omits advances and cannot supply the opening balance for a write.
export function projectBalances(
  signed: Record<string, Balance> | undefined,
  local: readonly PendingCustomer[],
  entries: readonly Entry[],
) {
  const balances = { ...signed };
  for (const [id, balance] of Object.entries(balances)) {
    if (!Number.isFinite(balance?.outstanding)) delete balances[id];
  }
  const pending = new Set<string>();
  const unknown = new Set(Object.keys(signed ?? {}).filter(id => !balances[id]));
  const seen = new Set<string>();
  for (const { id } of local) {
    balances[id] ??= { outstanding: 0, ageDays: null };
  }
  for (const entry of entries) {
    if (!entry.pending || seen.has(entry.id)) continue;
    seen.add(entry.id);
    const id = entry.customerId;
    pending.add(id);
    const prior = balances[id];
    if (!prior) {
      unknown.add(id);
      continue;
    }
    const outstanding =
      prior.outstanding + (entry.type === "credit" ? entry.amount : -entry.amount);
    balances[id] = {
      outstanding,
      ageDays: outstanding <= 0 ? null : (prior.ageDays ?? 0),
    };
  }

  const totals = signed && !unknown.size ? summarizeBalances(balances) : null;
  return { balances, pending, unknown, totals };
}

export function collectionRows(
  serverRows: CollectionRow[],
  projection: ReturnType<typeof projectBalances>,
  customers: readonly (Customer | PendingCustomer)[],
  sort: "amount" | "age",
) {
  const { balances, pending } = projection;
  if (!pending.size) return serverRows;
  const rows = serverRows.filter((row) => !pending.has(row.customerId));
  const directory = new Map(customers.map((customer) => [customer.id, customer]));
  const server = new Map(serverRows.map((row) => [row.customerId, row]));
  for (const customerId of pending) {
    const balance = balances[customerId];
    const customer = directory.get(customerId) ?? server.get(customerId);
    if (!balance || balance.outstanding <= 0 || !customer) continue;
    rows.push({
      customerId,
      name: customer.name,
      phone: customer.phone,
      ...balance,
      oldestUnpaidCreditAt: null,
      pending: true,
    });
  }
  return rows.sort((a, b) =>
    sort === "age" ? (b.ageDays ?? 0) - (a.ageDays ?? 0) : b.outstanding - a.outstanding,
  );
}
