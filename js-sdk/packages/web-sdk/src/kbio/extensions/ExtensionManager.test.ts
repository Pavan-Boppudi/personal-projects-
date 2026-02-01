import { describe, expect, test } from "vitest";
import { ExtensionManager } from "./ExtensionManager";
import { resolveConfig } from "../internal/config";
import { DiagnosticsManager } from "../internal/diagnosticsManager";
import { PrivacyManager } from "../internal/privacyManager";
import { IdentityManager } from "../internal/identityManager";
import { SDK_NAME, SDK_VERSION } from "../constants";
import type { KbioConfig, KbioExtensionModule } from "../types";

function makeManager(overrides?: Partial<KbioConfig>, caps?: Record<string, unknown>) {
  const cfg: KbioConfig = {
    app_id: "a",
    api_key: "sk_test_b",
    endpoint: "https://kbio.example/telemetry",
    privacy: { consent_mode: "optional" },
    ...overrides,
    extensions: { ...(overrides?.extensions ?? {}) }
  };
  const resolved = resolveConfig(cfg);
  const privacy = new PrivacyManager(resolved);
  const diagnostics = new DiagnosticsManager({ name: SDK_NAME, version: SDK_VERSION, instance_id: "test" }, {});
  const identity = new IdentityManager({ storage: "memory" });
  const getCaps = () => (caps ?? {}) as any;
  return new ExtensionManager(resolved.extensions, {
    privacy,
    diagnostics,
    identity,
    sdk: { name: SDK_NAME, version: SDK_VERSION, instance_id: "test" },
    getCapabilities: getCaps,
    getPagePath: () => "/"
  });
}

describe("ExtensionManager", () => {
  test("rejects registration when extensions are disabled", () => {
    const manager = makeManager({ extensions: { enabled: false } });
    const res = manager.register({
      id: "custom.metrics",
      collection_tiers: ["standard"],
      budgets: { max_payload_bytes: 200, max_hook_time_ms: 5 },
      hooks: { buildPayload: () => ({ value: 1 }) }
    });
    expect(res.ok).toBe(false);
  });

  test("builds telemetry for a registered module when enabled", () => {
    const manager = makeManager({ extensions: { enabled: true } });
    const module: KbioExtensionModule = {
      id: "custom.metrics",
      collection_tiers: ["standard", "extended"],
      budgets: { max_payload_bytes: 200, max_hook_time_ms: 5 },
      hooks: { buildPayload: () => ({ value: 1 }) }
    };
    const res = manager.register(module);
    expect(res.ok).toBe(true);
    manager.start();
    const payload = manager.buildTelemetry();
    expect(payload).toEqual({ "custom.metrics": { value: 1 } });
  });

  test("skips modules when required capabilities are missing", () => {
    const caps = { input: { pointer: { available: false } } };
    const manager = makeManager({ extensions: { enabled: true } }, caps);
    const module: KbioExtensionModule = {
      id: "custom.pointer",
      collection_tiers: ["standard"],
      required_capabilities: ["input.pointer"],
      budgets: { max_payload_bytes: 200, max_hook_time_ms: 5 },
      hooks: { buildPayload: () => ({ value: 1 }) }
    };
    expect(manager.register(module).ok).toBe(true);
    manager.start();
    const payload = manager.buildTelemetry();
    expect(payload).toBeUndefined();
  });
});
