import { afterEach, beforeEach, expect, test } from "bun:test";
import { Database } from "bun:sqlite";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createWriteQueue, initializeQueue } from "./write-queue";
import type { QueueItem } from "./queue-core";

let dir: string;
let sqlite: Database;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "ledger-queue-"));
  sqlite = new Database(join(dir, "queue.db"));
});
afterEach(() => {
  sqlite.close();
  rmSync(dir, { recursive: true, force: true });
});

function queue(
  send: (item: QueueItem) => Promise<string | void>,
  userId = "u1",
  changed: (items: QueueItem[]) => void = () => {},
  refresh: (rows: string[]) => Promise<void> = async () => {},
) {
  const accepted: string[][] = [];
  const instance = createWriteQueue<string>({
    userId,
    send,
    getDb: () =>
      initializeQueue({
        async execAsync(sql) {
          sqlite.exec(sql);
        },
        async runAsync(sql, params) {
          sqlite.run(sql, params);
        },
        async getAllAsync<T>(sql: string, params: string[] = []) {
          return sqlite.query(sql).all(...params) as T[];
        },
      }),
    newId: () => crypto.randomUUID(),
    active: () => true,
    busy: () => {},
    changed,
    accepted: async (rows) => {
      accepted.push(rows);
      await refresh(rows);
    },
  });
  return { ...instance, accepted };
}
test("restart preserves submission order, device IDs and account isolation", async () => {
  const offline = queue(async () => {
    throw new Error("offline");
  });
  const customer = await offline.submit(
    "customer.create",
    { name: "A" },
    false,
  );
  const entry = await offline.submit(
    "transaction.create",
    { id: "overridden", customerId: customer },
    false,
  );
  sqlite.close();
  sqlite = new Database(join(dir, "queue.db"));
  const calls: QueueItem[] = [];
  const online = queue(async (item) => {
    calls.push(item);
    if (item.kind === "transaction.create") return "server-" + item.id;
  });
  expect(await queue(async () => {}, "u2").list()).toEqual([]);
  expect(await online.sync()).toBe(2);
  expect(calls.map((item) => item.payload.id)).toEqual([customer, entry]);
  expect(calls[1].payload.customerId).toBe(customer);
  expect(online.accepted).toEqual([["server-" + entry]]);
  expect(await online.sync()).toBe(0);
  expect(await online.list()).toEqual([]);
  expect(sqlite.query("select * from offline_queue").all()).toEqual([]);
});

test("transient failure stops the pass and retries the same ID before dependent entries", async () => {
  const sent: string[] = [];
  const q = queue(async (item) => {
    sent.push(item.id);
    if (sent.length === 1)
      throw Object.assign(new Error("expired"), { status: 401 });
  });
  const customer = await q.submit("customer.create", {}, false);
  const entry = await q.submit(
    "transaction.create",
    { customerId: customer },
    false,
  );
  expect(await q.sync()).toBe(0);
  expect(await q.list()).toMatchObject([
    { status: "pending", attempts: 1, lastError: "expired" },
    { status: "pending", attempts: 0 },
  ]);
  expect(await q.sync()).toBe(2);
  expect(sent).toEqual([customer, customer, entry]);
});

test("concurrent submission during reconnect gets its own rejection, with retry and discard", async () => {
  let release!: () => void;
  let started!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const running = new Promise<void>((resolve) => {
    started = resolve;
  });
  let reject = true;
  const sent: string[] = [];
  const q = queue(async (item) => {
    sent.push(item.id);
    if (sent.length === 1) {
      started();
      await gate;
    }
    if (reject && item.payload.invalid)
      throw Object.assign(new Error("invalid amount"), { status: 400 });
    return item.id;
  });
  const original = await q.submit("transaction.create", {}, false);
  const sync = q.sync();
  await running;
  const bad = q.submit("transaction.create", { invalid: true }, true);
  const good = q.submit("transaction.create", {}, true);
  const results = Promise.allSettled([bad, good]);
  release();
  expect(await sync).toBe(1);
  const [failure, success] = await results;
  expect(failure).toMatchObject({
    status: "rejected",
    reason: { message: "invalid amount" },
  });
  expect(success.status).toBe("fulfilled");
  expect(sent).toHaveLength(3);
  expect(q.accepted.flat()).toEqual([original, sent[2]]);
  expect(await q.list()).toMatchObject([
    { id: sent[1], status: "failed", attempts: 1 },
  ]);
  await q.retry(sent[1]);
  expect(await q.list()).toMatchObject([
    { id: sent[1], status: "failed", attempts: 2 },
  ]);
  await q.discard(sent[1]);
  expect(await q.list()).toEqual([]);
  await expect(
    q.submit("transaction.create", { invalid: true }, true),
  ).rejects.toThrow("invalid amount");
  const [failed] = await q.list();
  reject = false;
  await q.retry(failed.id);
  expect(q.accepted.flat().at(-1)).toBe(failed.id);
  expect(await q.list()).toEqual([]);
});

test("a rejection reaches its submitter even if immediately discarded", async () => {
  let discard: Promise<void> | undefined;
  const q = queue(
    async () => {
      throw Object.assign(new Error("customer rejected"), { status: 409 });
    },
    "u1",
    (items) => {
      const failed = items.find((item) => item.status === "failed");
      if (failed) discard = q.discard(failed.id);
    },
  );
  await expect(q.submit("customer.create", {}, true)).rejects.toThrow(
    "customer rejected",
  );
  await discard;
  expect(await q.list()).toEqual([]);
});

test("concurrent reload keeps accepted rows visible until the cache takes over", async () => {
  let startSecond!: () => void;
  const secondStarted = new Promise<void>((resolve) => {
    startSecond = resolve;
  });
  let resume!: () => void;
  const gate = new Promise<void>((resolve) => {
    resume = resolve;
  });
  let finishRefresh!: () => void;
  const refresh = new Promise<void>((resolve) => {
    finishRefresh = resolve;
  });
  let patched!: () => void;
  const patchStarted = new Promise<void>((resolve) => {
    patched = resolve;
  });
  let pending: string[] = [];
  let confirmed: string[] = [];
  const q = queue(
    async (item) => {
      if (item.payload.wait) {
        startSecond();
        await gate;
      }
      return item.id;
    },
    "u1",
    (rows) => {
      pending = rows.map((row) => row.id);
    },
    async (rows) => {
      confirmed = rows;
      patched();
      await refresh;
    },
  );
  const first = await q.submit("customer.create", {}, false);
  const second = await q.submit(
    "transaction.create",
    { customerId: first, wait: true },
    false,
  );
  const syncing = q.sync();
  await secondStarted;
  const third = await q.submit(
    "transaction.create",
    { customerId: first },
    false,
  );
  expect(pending).toEqual([first, second, third]);
  resume();
  await patchStarted;
  expect(confirmed).toEqual([first, second]);
  expect(pending).toEqual([third]);
  finishRefresh();
  expect(await syncing).toBe(2);
});
