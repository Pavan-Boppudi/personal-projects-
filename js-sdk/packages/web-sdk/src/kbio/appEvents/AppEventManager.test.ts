import { describe, expect, test } from "vitest";
import { AppEventManager } from "./AppEventManager";
import { resolveConfig } from "../internal/config";
import { DiagnosticsManager } from "../internal/diagnosticsManager";
import { PrivacyManager } from "../internal/privacyManager";
import type { KbioConfig } from "../types";

function makeManager(overrides?: Partial<KbioConfig>) {
  const cfg: KbioConfig = {
    app_id: "a",
    api_key: "sk_test_b",
    endpoint: "https://kbio.example/telemetry",
    privacy: { consent_mode: "optional" },
    ...overrides,
    app_events: { ...(overrides?.app_events ?? {}) }
  };
  const resolved = resolveConfig(cfg);
  const privacy = new PrivacyManager(resolved);
  const diagnostics = new DiagnosticsManager({ name: "kbio", version: "0", instance_id: "test" }, {});
  return { manager: new AppEventManager(resolved.app_events, privacy, diagnostics), diagnostics };
}

describe("AppEventManager", () => {
  test("enforces event name prefix when configured", () => {
    const { manager, diagnostics } = makeManager({
      app_events: { event_name_required_prefix: "auth." }
    });
    manager.track("auth.login", { ok: true });
    manager.track("billing.charge", { ok: true });

    const flush = manager.flush();
    expect(flush?.events.length).toBe(1);
    expect(flush?.events[0].name).toBe("auth.login");
    expect(flush?.dropped_events).toBe(1);
    expect(diagnostics.snapshot().counters.app_events_dropped_name_prefix_mismatch).toBe(1);
  });

  test("applies transform before allowlist filtering", () => {
    const { manager } = makeManager({
      app_events: {
        allowed_event_names: ["auth.login_v2"],
        allowed_prop_keys: ["amount_bucket"],
        transform: (_name, props) => {
          const amount = typeof props.amount === "number" ? props.amount : 0;
          return {
            name: "auth.login_v2",
            props: { amount_bucket: amount > 100 ? "high" : "low" }
          };
        }
      }
    });

    manager.track("auth.login", { amount: 12 });
    const flush = manager.flush();
    expect(flush?.events.length).toBe(1);
    expect(flush?.events[0].name).toBe("auth.login_v2");
    expect(flush?.events[0].props).toEqual({ amount_bucket: "low" });
  });

  test("drops events when transform throws", () => {
    const { manager, diagnostics } = makeManager({
      app_events: {
        transform: () => {
          throw new Error("boom");
        }
      }
    });

    manager.track("auth.login", { ok: true });
    const flush = manager.flush();
    expect(flush?.events.length ?? 0).toBe(0);
    expect(flush?.dropped_events).toBe(1);
    expect(diagnostics.snapshot().counters.app_events_dropped_transform_error).toBe(1);
  });
});
