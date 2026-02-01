export type QueueEntry = {
  payloadId: string;
  body: string;
  byteSize: number;
  sha256: string;
  queuedAt: string; // ISO
  createdAtMs: number; // for GC
};

export interface QueueStore {
  init(): Promise<void>;
  list(): Promise<QueueEntry[]>;
  put(entry: QueueEntry): Promise<void>;
  delete(payloadId: string): Promise<void>;
  clear(): Promise<void>;
}

