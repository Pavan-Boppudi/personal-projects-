// @vitest-environment jsdom
import { beforeEach, describe, expect, test, vi, afterEach } from "vitest";
import { clearPersistedDiagnostics, loadPersistedDiagnostics, savePersistedDiagnostics } from "./diagnosticsPersistence";

const baseConfig = {
  enabled: true,
  storage: "session" as const,
  ttl_ms: 5000,
  max_bytes: 4096
};

beforeEach(() => {
  window.sessionStorage.clear();
  window.localStorage.clear();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("diagnosticsPersistence", () => {
  test("saves and loads diagnostics snapshot", () => {
    const res = savePersistedDiagnostics(baseConfig, {
      counters: { a: 1 },
      last_error: { code: "x", at: "now" },
      recent_error_codes: ["x", "y"]
    });
    expect(res.ok).toBe(true);

    const loaded = loadPersistedDiagnostics(baseConfig);
    expect(loaded.ok).toBe(true);
    if (loaded.ok) {
      expect(loaded.data.counters).toEqual({ a: 1 });
      expect(loaded.data.last_error?.code).toBe("x");
      expect(loaded.data.recent_error_codes).toEqual(["x", "y"]);
      expect(loaded.data.saved_at).toBeTruthy();
      expect(loaded.data.expires_at).toBeTruthy();
    }
  });

  test("expires snapshots after ttl", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));

    const res = savePersistedDiagnostics({ ...baseConfig, ttl_ms: 1000 }, { counters: {}, recent_error_codes: [] });
    expect(res.ok).toBe(true);

    vi.setSystemTime(new Date("2026-01-01T00:00:02Z"));
    const loaded = loadPersistedDiagnostics({ ...baseConfig, ttl_ms: 1000 });
    expect(loaded.ok).toBe(false);
    if (!loaded.ok) {
      expect(loaded.reason).toBe("expired");
    }
  });

  test("rejects snapshots that exceed size cap", () => {
    const res = savePersistedDiagnostics(
      { ...baseConfig, max_bytes: 50 },
      { counters: { huge: 1 }, last_error: { code: "x", at: "now" }, recent_error_codes: Array(20).fill("err") }
    );
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.reason).toBe("too_large");
    }
  });

  test("clears stored diagnostics", () => {
    savePersistedDiagnostics(baseConfig, { counters: { a: 1 }, recent_error_codes: [] });
    clearPersistedDiagnostics(baseConfig);
    const loaded = loadPersistedDiagnostics(baseConfig);
    expect(loaded.ok).toBe(false);
  });
});
