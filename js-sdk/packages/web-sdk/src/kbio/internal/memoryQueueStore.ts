import type { QueueEntry, QueueStore } from "./queueStore";

export class MemoryQueueStore implements QueueStore {
  private entries = new Map<string, QueueEntry>();

  async init(): Promise<void> {}

  async list(): Promise<QueueEntry[]> {
    return Array.from(this.entries.values()).sort((a, b) => a.createdAtMs - b.createdAtMs);
  }

  async put(entry: QueueEntry): Promise<void> {
    this.entries.set(entry.payloadId, entry);
  }

  async delete(payloadId: string): Promise<void> {
    this.entries.delete(payloadId);
  }

  async clear(): Promise<void> {
    this.entries.clear();
  }
}

