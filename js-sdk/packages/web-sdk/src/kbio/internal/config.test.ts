import { describe, expect, test } from "vitest";
import { resolveConfig, mergeConfig } from "./config";

describe("resolveConfig", () => {
  test("requires app_id/api_key/endpoint", () => {
    expect(() =>
      // @ts-expect-error - test invalid config
      resolveConfig({ app_id: "", api_key: "sk_test_x", endpoint: "y" })
    ).toThrow(/app_id is required/);
    expect(() =>
      // @ts-expect-error - test invalid config
      resolveConfig({ app_id: "a", api_key: "", endpoint: "y" })
    ).toThrow(/api_key is required/);
    expect(() =>
      // @ts-expect-error - test invalid config
      resolveConfig({ app_id: "a", api_key: "sk_test_b", endpoint: "" })
    ).toThrow(/endpoint is required/);
  });

  test("applies safe defaults", () => {
    const cfg = resolveConfig({ app_id: "a", api_key: "sk_test_b", endpoint: "https://x" });
    expect(cfg.privacy.consent_mode).toBe("required");
    expect(cfg.transport.send_interval_ms).toBeGreaterThanOrEqual(1000);
    expect(cfg.multitab.enabled).toBe(false);
  });

  test("multitab enables via transport flag when unset", () => {
    const cfg = resolveConfig({
      app_id: "a",
      api_key: "sk_test_b",
      endpoint: "https://x",
      transport: { enable_multitab_leader: true }
    });
    expect(cfg.multitab.enabled).toBe(true);
  });

  test("rejects invalid multitab.hidden_policy", () => {
    expect(() =>
      resolveConfig({
        app_id: "a",
        api_key: "sk_test_b",
        endpoint: "https://x",
        // @ts-expect-error test invalid policy
        multitab: { hidden_policy: "invalid" }
      })
    ).toThrow(/multitab.hidden_policy/);
  });
});

describe("mergeConfig", () => {
  test("ignores app_id/api_key/endpoint overrides", () => {
    const base = resolveConfig({ app_id: "a", api_key: "sk_test_b", endpoint: "https://x" });
    const { next, ignoredKeys } = mergeConfig(base, { app_id: "zzz", api_key: "sk_test_yyy", endpoint: "https://no" });
    expect(next.app_id).toBe("a");
    expect(next.api_key).toBe("sk_test_b");
    expect(next.endpoint).toBe("https://x");
    expect(ignoredKeys.sort()).toEqual(["api_key", "app_id", "endpoint"]);
  });
});
