// @vitest-environment jsdom
import { afterEach, describe, expect, test, vi } from "vitest";
import { MultiTabCoordinator } from "./MultiTabCoordinator";
import { resolveConfig } from "../internal/config";
import { DiagnosticsManager } from "../internal/diagnosticsManager";
import { IdentityManager } from "../internal/identityManager";
import { SDK_NAME, SDK_VERSION } from "../constants";

type BCListener = (event: MessageEvent) => void;

class FakeBroadcastChannel {
  static channels = new Map<string, Set<FakeBroadcastChannel>>();
  private listeners = new Set<BCListener>();
  constructor(public name: string) {
    const existing = FakeBroadcastChannel.channels.get(name) ?? new Set();
    existing.add(this);
    FakeBroadcastChannel.channels.set(name, existing);
  }
  postMessage(data: any) {
    const peers = FakeBroadcastChannel.channels.get(this.name);
    if (!peers) return;
    for (const peer of peers) {
      if (peer === this) continue;
      for (const listener of peer.listeners) {
        listener({ data } as MessageEvent);
      }
    }
  }
  addEventListener(_type: "message", cb: BCListener) {
    this.listeners.add(cb);
  }
  removeEventListener(_type: "message", cb: BCListener) {
    this.listeners.delete(cb);
  }
  close() {
    const peers = FakeBroadcastChannel.channels.get(this.name);
    peers?.delete(this);
  }
}

const realBroadcastChannel = globalThis.BroadcastChannel;

afterEach(() => {
  FakeBroadcastChannel.channels.clear();
  globalThis.BroadcastChannel = realBroadcastChannel;
});

function makeCoordinator(opts?: { enabled?: boolean; identityStorageBlocked?: boolean; identityStorage?: "localstorage" | "memory" }) {
  const cfg = resolveConfig({
    app_id: "a",
    api_key: "sk_test_b",
    endpoint: "https://kbio.example/telemetry",
    multitab: { enabled: opts?.enabled ?? true }
  });
  const diagnostics = new DiagnosticsManager({ name: SDK_NAME, version: SDK_VERSION, instance_id: "test" }, {});
  const identity = new IdentityManager({ storage: opts?.identityStorage ?? "memory" });
  return {
    coordinator: new MultiTabCoordinator(cfg.multitab, {
      diagnostics,
      identity,
      identityStorageBlocked: opts?.identityStorageBlocked ?? false
    }),
    diagnostics,
    identity
  };
}

describe("MultiTabCoordinator", () => {
  test("disabled coordination reports none role but remains leader", () => {
    const { coordinator } = makeCoordinator({ enabled: false });
    const states: any[] = [];
    coordinator.start((state) => states.push(state));
    expect(states.length).toBeGreaterThan(0);
    const last = states[states.length - 1];
    expect(last.role).toBe("none");
    expect(last.isLeader).toBe(true);
    coordinator.stop();
  });

  test("device_id sharing uses broadcast channel when storage blocked", async () => {
    globalThis.BroadcastChannel = FakeBroadcastChannel as any;
    const provider = makeCoordinator({ enabled: true, identityStorage: "localstorage", identityStorageBlocked: false });
    const requester = makeCoordinator({ enabled: true, identityStorage: "memory", identityStorageBlocked: true });

    provider.coordinator.start(() => {});
    requester.coordinator.start(() => {});

    await new Promise((r) => setTimeout(r, 20));

    expect(requester.identity.getDeviceId()).toBe(provider.identity.getDeviceId());
    provider.coordinator.stop();
    requester.coordinator.stop();
  });
});
