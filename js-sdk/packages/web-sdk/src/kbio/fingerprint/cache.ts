type Db = IDBDatabase;

type CacheRecord = { cacheKey: string; createdAtMs: number; payload: unknown };

export class FingerprintCache {
  private db?: Db;

  constructor(private opts: { dbName?: string } = {}) {}

  async init(): Promise<void> {
    if (typeof indexedDB === "undefined") throw new Error("indexeddb_unavailable");
    this.db = await openDb(this.opts.dbName ?? "kbio", 1);
  }

  async get(cacheKey: string, ttlMs: number): Promise<CacheRecord | undefined> {
    const db = this.requireDb();
    const rec = await tx(db, "readonly", async (store) => {
      return await reqPromise<CacheRecord | undefined>(store.get(cacheKey));
    });
    if (!rec) return undefined;
    if (Date.now() - rec.createdAtMs > ttlMs) {
      await this.delete(cacheKey);
      return undefined;
    }
    return rec;
  }

  async put(cacheKey: string, payload: unknown): Promise<void> {
    const db = this.requireDb();
    const rec: CacheRecord = { cacheKey, createdAtMs: Date.now(), payload };
    await tx(db, "readwrite", async (store) => {
      await reqPromise(store.put(rec));
    });
  }

  async delete(cacheKey: string): Promise<void> {
    const db = this.requireDb();
    await tx(db, "readwrite", async (store) => {
      await reqPromise(store.delete(cacheKey));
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
      if (!db.objectStoreNames.contains("fingerprint_cache")) {
        db.createObjectStore("fingerprint_cache", { keyPath: "cacheKey" });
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
  const t = db.transaction("fingerprint_cache", mode);
  const store = t.objectStore("fingerprint_cache");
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
