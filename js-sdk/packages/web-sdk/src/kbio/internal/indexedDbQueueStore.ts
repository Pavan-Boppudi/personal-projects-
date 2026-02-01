import type { QueueEntry, QueueStore } from "./queueStore";

type Db = IDBDatabase;

export class IndexedDbQueueStore implements QueueStore {
  private db?: Db;

  constructor(private opts: { dbName?: string } = {}) {}

  async init(): Promise<void> {
    if (typeof indexedDB === "undefined") throw new Error("indexeddb_unavailable");
    this.db = await openDb(this.opts.dbName ?? "kbio", 1);
  }

  async list(): Promise<QueueEntry[]> {
    const db = this.requireDb();
    return await tx(db, "readonly", async (store) => {
      const all = await reqPromise<QueueEntry[]>(store.getAll());
      return (all ?? []).sort((a, b) => a.createdAtMs - b.createdAtMs);
    });
  }

  async put(entry: QueueEntry): Promise<void> {
    const db = this.requireDb();
    await tx(db, "readwrite", async (store) => {
      await reqPromise(store.put(entry));
    });
  }

  async delete(payloadId: string): Promise<void> {
    const db = this.requireDb();
    await tx(db, "readwrite", async (store) => {
      await reqPromise(store.delete(payloadId));
    });
  }

  async clear(): Promise<void> {
    const db = this.requireDb();
    await tx(db, "readwrite", async (store) => {
      await reqPromise(store.clear());
    });
  }

  private requireDb(): Db {
    if (!this.db) throw new Error("db_not_initialized");
    return this.db;
  }
}

function openDb(name: string, version: number): Promise<Db> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(name, version);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("queue")) {
        db.createObjectStore("queue", { keyPath: "payloadId" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("indexeddb_open_failed"));
  });
}

async function tx<T>(
  db: Db,
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore) => Promise<T>
): Promise<T> {
  const t = db.transaction("queue", mode);
  const store = t.objectStore("queue");
  const result = await fn(store);
  await new Promise<void>((resolve, reject) => {
    t.oncomplete = () => resolve();
    t.onerror = () => reject(t.error ?? new Error("indexeddb_tx_failed"));
    t.onabort = () => reject(t.error ?? new Error("indexeddb_tx_aborted"));
  });
  return result;
}

function reqPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("indexeddb_request_failed"));
  });
}

