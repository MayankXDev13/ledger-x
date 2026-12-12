# RFC — Consistent ledger reads and writes

Implemented in the web, Expo and API workspaces. The public HTTP responses and
screen-facing mutation hooks keep their existing shapes.

## Problem

Editing a ₹100 credit to ₹150 after a ₹40 payment changed the summary to ₹110
while the payment still showed ₹60. Both clients maintained their own cache
updates. Mobile additionally inferred whether a particular write succeeded from
a replay count, then reconstructed the transaction using the device clock.

On the server, paginated history and statements calculated balances separately.
The three receivables views shared FIFO math but each selected and combined
its own rows. Tests that supplied precomputed database answers missed mistakes
in selection, ordering and aggregation.

## Proposed Interface

Callers describe a confirmed mutation once. The cache module owns the affected
query keys, signed differences, chronological ordering and refresh.

```ts
await reconcileTransactions(client, [{ kind: "updated", tx }]);
await reconcileTransactions(client, [{ kind: "deleted", id }]);
```

Mobile binds a queue to one signed-in user. A submission resolves with its
device ID for pending or accepted writes and throws on permanent rejection.
A sync reports a count for the indicator. The accepted batch carries the
server records used for cache reconciliation.

```ts
const id = await queue.submit("transaction.create", payload, online);
await queue.sync();
```

On the server the shared reads expose the shapes each route needs.

```ts
const ledger = customerLedger(db, userId, customerId);
await ledger.history({ page: 2, pageSize: 10, start });
await ledger.statement({ start });

const snapshot = await readReceivables(db, userId);
snapshot.balances();
snapshot.collection("age");
snapshot.analytics();
```

## Dependency Strategy

- In-process cache tests use a real QueryClient.
- SQLite storage uses Expo on device and Bun SQLite on disk in tests. A
  scripted sender substitutes for the owned API during queue tests.
- API tests apply the project's SQL migrations to PGlite and call the HTTP
  routes through Drizzle. Production continues to use PostgreSQL.

## Testing Strategy

- Replace duplicate cache-helper tests with multi-page edits, deletion,
  replay, credit-to-payment changes and filtered-range assertions.
- Replace simulated queue transitions with restart, failure, retry, discard,
  concurrent submission and user isolation scenarios.
- Replace canned database totals with a seeded ledger shared by the history,
  statement, collection, balances and dashboard requests. Retain independent
  validation, authentication, flag, numeric conversion and FIFO edge cases.

## Implementation Recommendations

Route all confirmed mutations through the shared cache operation. Let server
refresh resolve information that cannot be reconstructed from a partial
ledger, including exact aging and top-debtor membership. Keep pending rows
separate from confirmed totals. Replay must preserve the original UUID and
stop at the first transient failure.

Keep filtering and the running window in SQL before pagination. Read each
report in a consistent snapshot. Customer balances include overpayments,
while collection and total receivables include positive balances only.
