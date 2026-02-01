// @vitest-environment jsdom
import { describe, expect, test } from "vitest";
import { resolveConfig } from "./config";
import { IdentityManager } from "./identityManager";
import { PrivacyManager } from "./privacyManager";
import { buildPayload } from "./payloadBuilder";

describe("buildPayload", () => {
  test("normalizes page url (no query/hash) and includes instance_id", () => {
    const cfg = resolveConfig({ app_id: "a", api_key: "sk_test_b", endpoint: "https://x" });
    const id = new IdentityManager();
    const pm = new PrivacyManager(cfg);
    pm.setConsent({ fraudPrevention: true }, "test");

    window.history.pushState({}, "", "/path?secret=1#hash");
    document.title = "t";

    const { payload } = buildPayload({
      config: cfg,
      instanceId: "00000000-0000-0000-0000-000000000000",
      identity: id,
      privacy: pm,
      mode: "continuous",
      collection_window: { start_ms: 1, end_ms: 2 },
      page_loaded_at_ms: 123,
      telemetry: { demo: true }
    });

    expect((payload.sdk as any).instance_id).toBe("00000000-0000-0000-0000-000000000000");
    expect((payload.context as any).page.url).toBe(`${window.location.origin}/path`);
    expect((payload.telemetry as any).demo).toBe(true);
  });

  test("increments session_pulse exactly once per build", () => {
    const cfg = resolveConfig({ app_id: "a", api_key: "sk_test_b", endpoint: "https://x" });
    const id = new IdentityManager();
    const pm = new PrivacyManager(cfg);
    pm.setConsent({ fraudPrevention: true }, "test");

    const a = buildPayload({
      config: cfg,
      instanceId: "x",
      identity: id,
      privacy: pm,
      mode: "continuous",
      collection_window: { start_ms: 1, end_ms: 2 },
      page_loaded_at_ms: 1,
      telemetry: {}
    }).payload;
    const b = buildPayload({
      config: cfg,
      instanceId: "x",
      identity: id,
      privacy: pm,
      mode: "continuous",
      collection_window: { start_ms: 1, end_ms: 2 },
      page_loaded_at_ms: 1,
      telemetry: {}
    }).payload;
    expect((a.identity as any).session_pulse).toBe(1);
    expect((b.identity as any).session_pulse).toBe(2);
  });
});
