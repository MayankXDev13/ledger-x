import * as SQLite from "expo-sqlite";
import * as Crypto from "expo-crypto";
import {
  createWriteQueue,
  initializeQueue,
  type QueueDatabase,
  type QueueObserver,
} from "./write-queue";
import {
  customersApi,
  transactionsApi,
  type Customer,
  type Transaction,
} from "./api";

let dbPromise: Promise<QueueDatabase> | undefined;
function getDb() {
  return (dbPromise ??=
    SQLite.openDatabaseAsync("ledgerx-offline.db").then(initializeQueue));
}

export async function clearQueue() {
  const db = await getDb();
  await db.runAsync("DELETE FROM offline_queue", []);
}

export function offlineQueue(
  userId: string,
  callbacks: QueueObserver<Customer | Transaction>,
) {
  return createWriteQueue<Customer | Transaction>({
    ...callbacks,
    userId,
    getDb,
    newId: () => Crypto.randomUUID(),
    async send({ kind, payload }) {
      if (kind === "customer.create") {
        return customersApi.create(
          payload as Parameters<typeof customersApi.create>[0],
        );
      }
      return transactionsApi.create(
        payload as Parameters<typeof transactionsApi.create>[0],
      );
    },
  });
}
