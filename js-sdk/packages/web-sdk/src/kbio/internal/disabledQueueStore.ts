import type { QueueEntry, QueueStore } from "./queueStore";

export class DisabledQueueStore implements QueueStore {
  async init(): Promise<void> {}
  async list(): Promise<QueueEntry[]> {
    return [];
  }
  async put(_entry: QueueEntry): Promise<void> {}
  async delete(_payloadId: string): Promise<void> {}
  async clear(): Promise<void> {}
}

