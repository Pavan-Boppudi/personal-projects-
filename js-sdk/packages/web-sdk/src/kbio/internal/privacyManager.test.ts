// @vitest-environment jsdom
import { describe, expect, test, vi } from "vitest";
import { resolveConfig } from "./config";
import { PrivacyManager } from "./privacyManager";

function setPrivacySignals(opts: { dnt?: "0" | "1"; gpc?: boolean }) {
  Object.defineProperty(window.navigator, "doNotTrack", { value: opts.dnt ?? "0", configurable: true });
  Object.defineProperty(window.navigator, "globalPrivacyControl", { value: opts.gpc ?? false, configurable: true });
}

describe("PrivacyManager", () => {
  test("default consent_mode=required starts as unknown", () => {
    setPrivacySignals({ dnt: "0", gpc: false });
    const cfg = resolveConfig({ app_id: "a", api_key: "sk_test_b", endpoint: "https://x" });
    const pm = new PrivacyManager(cfg);
    expect(pm.getConsentSnapshot().state).toBe("unknown");
    expect(pm.isCollectionAllowed()).toBe(false);
  });

  test("consent_mode=optional starts as granted", () => {
    setPrivacySignals({ dnt: "0", gpc: false });
    const cfg = resolveConfig({
      app_id: "a",
      api_key: "sk_test_b",
      endpoint: "https://x",
      privacy: { consent_mode: "optional" }
    });
    const pm = new PrivacyManager(cfg);
    expect(pm.getConsentSnapshot().state).toBe("granted");
    expect(pm.isCollectionAllowed()).toBe(true);
  });

  test("DNT/GPC deny when respect_privacy_signals=true", () => {
    setPrivacySignals({ dnt: "1", gpc: false });
    const cfg = resolveConfig({
      app_id: "a",
      api_key: "sk_test_b",
      endpoint: "https://x",
      privacy: { consent_mode: "optional", respect_privacy_signals: true }
    });
    const pm = new PrivacyManager(cfg);
    expect(pm.getConsentSnapshot().state).toBe("denied");
    expect(pm.isCollectionAllowed()).toBe(false);
  });

  test("setConsent transitions and stamps metadata", () => {
    setPrivacySignals({ dnt: "0", gpc: false });
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-31T00:00:00.000Z"));

    const cfg = resolveConfig({ app_id: "a", api_key: "sk_test_b", endpoint: "https://x" });
    const pm = new PrivacyManager(cfg);
    pm.setConsent({ fraudPrevention: true }, "cmp");
    const snap = pm.getConsentSnapshot();
    expect(snap.state).toBe("granted");
    expect(snap.source).toBe("cmp");
    expect(snap.updatedAt).toBe("2026-01-31T00:00:00.000Z");

    vi.useRealTimers();
  });
});

