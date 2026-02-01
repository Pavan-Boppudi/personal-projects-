export class Emitter<EventName extends string> {
  private listeners = new Map<EventName, Set<(payload: unknown) => void>>();

  on(eventName: EventName, cb: (payload: unknown) => void): () => void {
    const set = this.listeners.get(eventName) ?? new Set();
    set.add(cb);
    this.listeners.set(eventName, set);
    return () => {
      const current = this.listeners.get(eventName);
      current?.delete(cb);
      if (current && current.size === 0) this.listeners.delete(eventName);
    };
  }

  emit(eventName: EventName, payload: unknown): void {
    const set = this.listeners.get(eventName);
    if (!set) return;
    for (const cb of set) {
      try {
        cb(payload);
      } catch {
        // never throw into host app
      }
    }
  }
}

