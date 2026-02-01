type Subscriber = (event: unknown) => void;

type BusState = {
  subscribers: Set<Subscriber>;
  publish: (event: unknown) => void;
  subscribe: (fn: Subscriber) => () => void;
};

const state: BusState = (globalThis as any).__kbio_bus__ ?? {
  subscribers: new Set<Subscriber>(),
  publish(event: unknown) {
    for (const fn of state.subscribers) {
      try {
        fn(event);
      } catch {
        // ignore
      }
    }
  },
  subscribe(fn: Subscriber) {
    state.subscribers.add(fn);
    return () => state.subscribers.delete(fn);
  }
};

(globalThis as any).__kbio_bus__ = state;

export function publish(event: unknown): void {
  state.publish(event);
}

export function subscribe(fn: Subscriber): () => void {
  return state.subscribe(fn);
}

