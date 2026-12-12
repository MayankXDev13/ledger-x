import {
  classifyFailure,
  createReplayGuard,
  type QueueItem,
  type QueueKind,
} from "./queue-core";

export interface QueueDatabase {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, params: string[]): Promise<unknown>;
  getAllAsync<T>(sql: string, params: string[]): Promise<T[]>;
}

export async function initializeQueue(db: QueueDatabase) {
  await db.execAsync(`
        PRAGMA journal_mode = WAL;
        CREATE TABLE IF NOT EXISTS offline_queue (
          id TEXT PRIMARY KEY NOT NULL,
          user_id TEXT,
          kind TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'pending',
          seq INTEGER NOT NULL,
          payload TEXT NOT NULL,
          created_at TEXT NOT NULL,
          synced_at TEXT,
          attempts INTEGER NOT NULL DEFAULT 0,
          last_error TEXT
        );
        CREATE INDEX IF NOT EXISTS offline_queue_status_seq
          ON offline_queue (status, seq);
      `);
  // Migrate databases created before user_id scoping existed.
  const columns = await db.getAllAsync<{ name: string }>(
    "PRAGMA table_info(offline_queue)",
    [],
  );
  if (!columns.some((col) => col.name === "user_id")) {
    await db.execAsync("ALTER TABLE offline_queue ADD COLUMN user_id TEXT");
  }
  await db.execAsync(
    "CREATE INDEX IF NOT EXISTS offline_queue_user_status_seq ON offline_queue (user_id, status, seq)",
  );
  return db;
}

function rowToItem(row: {
  id: string;
  kind: string;
  status: string;
  seq: number;
  payload: string;
  created_at: string;
  synced_at: string | null;
  attempts: number;
  last_error: string | null;
}): QueueItem {
  return {
    id: row.id,
    kind: row.kind as QueueKind,
    status: row.status as QueueItem["status"],
    seq: row.seq,
    payload: JSON.parse(row.payload) as Record<string, unknown>,
    createdAt: row.created_at,
    syncedAt: row.synced_at,
    attempts: row.attempts,
    lastError: row.last_error,
  };
}

export type QueueObserver<T> = {
  active: () => boolean;
  busy: (value: boolean) => void;
  changed: (items: QueueItem[]) => void;
  accepted: (entries: T[]) => Promise<void>;
};

type QueueOptions<T> = QueueObserver<T> & {
  userId: string;
  getDb: () => Promise<QueueDatabase>;
  newId: () => string;
  send: (item: QueueItem) => Promise<T | void>;
};

// Each instance belongs to one authenticated session. React supplies connectivity
// and observes this queue, but does not infer the outcome of a write from totals.
export function createWriteQueue<T>(options: QueueOptions<T>) {
  const { userId, active } = options;
  const guard = createReplayGuard();
  // Register before insertion so any pass that sees the row can notify the
  // original submitter, even if the user discards it during a cache refresh.
  const submissions = new Map<string, { rejection?: string }>();
  let ready: Promise<QueueDatabase> | undefined;
  function open() {
    return (ready ??= options.getDb().then(async (db) => {
      if (active()) {
        await db.runAsync(
          "UPDATE offline_queue SET user_id = ? WHERE user_id IS NULL",
          [userId],
        );
        await prune(db);
      }
      return db;
    }));
  }
  async function prune(db: QueueDatabase) {
    await db.runAsync(
      "DELETE FROM offline_queue WHERE user_id = ? AND status = 'synced'",
      [userId],
    );
  }
  async function list() {
    const db = await open();
    const rows = await db.getAllAsync<Parameters<typeof rowToItem>[0]>(
      "SELECT * FROM offline_queue WHERE user_id = ? AND status != 'synced' ORDER BY seq ASC",
      [userId],
    );
    return rows.map(rowToItem);
  }
  // During a batch, a concurrent submission can reload the queue between two
  // sends. Retain accepted overlays until the batch patches the client cache.
  const unpublished = new Map<string, QueueItem>();
  let revision = 0;
  async function reload() {
    const request = ++revision;
    const items = await list();
    if (!active() || request !== revision) return;
    for (const row of unpublished.values()) {
      if (!items.some((item) => item.id === row.id)) items.push(row);
    }
    options.changed(items.sort((a, b) => a.seq - b.seq));
  }

  async function replay() {
    const db = await open();
    const entries: T[] = [];
    let accepted = 0;

    for (const item of await list()) {
      if (!active()) break;
      if (item.status !== "pending") continue;
      let response: T | void;
      try {
        response = await options.send(item);
      } catch (error) {
        const status =
          error instanceof Error &&
          "status" in error &&
          typeof error.status === "number"
            ? error.status
            : null;
        const permanent = classifyFailure(status) === "permanent";
        const message =
          error instanceof Error ? error.message : "Unknown sync error";
        await db.runAsync(
          "UPDATE offline_queue SET status=?, last_error=?, attempts=attempts+1 WHERE user_id=? AND id=?",
          [permanent ? "failed" : "pending", message, userId, item.id],
        );
        if (!permanent) break;
        const submission = submissions.get(item.id);
        if (submission) submission.rejection = message;
        continue;
      }
      unpublished.set(item.id, item);
      await db.runAsync(
        "UPDATE offline_queue SET status='synced', synced_at=?, last_error=NULL, attempts=attempts+1 WHERE user_id=? AND id=?",
        [new Date().toISOString(), userId, item.id],
      );
      accepted++;
      if (response !== undefined) entries.push(response);
    }
    if (active()) {
      // accepted() patches cached views synchronously. Remove their overlays
      // in the same turn, before awaiting the authoritative network refresh.
      const request = ++revision;
      const remaining = await list();
      if (!active()) return accepted;
      const refresh = accepted ? options.accepted(entries) : undefined;
      unpublished.clear();
      if (request === revision) options.changed(remaining);
      else await reload();
      await refresh;
      if (accepted) await prune(db);
    }
    return accepted;
  }
  async function sync() {
    return (
      (await guard.run(async () => {
        if (!active()) return 0;
        options.busy(true);
        try {
          return await replay();
        } finally {
          if (active()) options.busy(false);
        }
      })) ?? 0
    );
  }
  async function submit(kind: QueueKind, payload: object, online: boolean) {
    const db = await open();
    if (!active()) throw new Error("Sign in required to save a write");
    const id = options.newId();
    const receipt: { rejection?: string } = {};
    if (online) submissions.set(id, receipt);
    try {
      await db.runAsync(
        `INSERT INTO offline_queue (id,user_id,kind,seq,payload,created_at)
      VALUES (?,?,?,COALESCE((SELECT MAX(seq) FROM offline_queue),0)+1,?,?)`,
        [
          id,
          userId,
          kind,
          JSON.stringify({ ...payload, id }),
          new Date().toISOString(),
        ],
      );
      await reload();
      if (online) await sync();
      if (receipt.rejection !== undefined) throw new Error(receipt.rejection);
      return id;
    } finally {
      submissions.delete(id);
    }
  }
  async function retry(id: string) {
    const db = await open();
    await db.runAsync(
      "UPDATE offline_queue SET status='pending', last_error=NULL WHERE user_id=? AND id=? AND status='failed'",
      [userId, id],
    );
    await reload();
    await sync();
  }
  async function discard(id: string) {
    const db = await open();
    await db.runAsync(
      "DELETE FROM offline_queue WHERE user_id=? AND id=? AND status='failed'",
      [userId, id],
    );
    await reload();
  }
  return { submit, sync, retry, discard, list, reload };
}
