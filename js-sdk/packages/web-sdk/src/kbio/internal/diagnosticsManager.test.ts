import { describe, expect, test, vi } from "vitest";
import { DiagnosticsManager } from "./diagnosticsManager";

const privacyStub = {
  getPrivacyBlock: () => ({
    consent_state: "granted",
    consent_source: "test",
    consent_updated_at: "now",
    collection_tier: "standard",
    respect_privacy_signals: false,
    privacy_signals: { dnt: false, gpc: false },
    suppression: { keyboard_suppressed_events: 0, mouse_suppressed_windows: 0, redacted_elements_seen: 0 }
  })
};

describe("DiagnosticsManager long task aggregation", () => {
  test("records unsupported reason when PerformanceObserver is missing", () => {
    const prev = (globalThis as any).PerformanceObserver;
    // @ts-expect-error simulate missing API
    delete (globalThis as any).PerformanceObserver;

    const diagnostics = new DiagnosticsManager({ name: "kbio", version: "0", instance_id: "test" }, {});
    diagnostics.startLongTaskObserver({ enabled: true, warnThresholdMs: 200 });
    const snapshot = diagnostics.getDiagnostics({
      privacy: privacyStub as any,
      transport: { queued: 0, sent: 0, failed: 0 }
    });

    expect(snapshot.performance?.supported).toBe(false);
    expect(snapshot.performance?.reason).toBe("UNSUPPORTED");

    if (prev) (globalThis as any).PerformanceObserver = prev;
  });

  test("aggregates long tasks and emits warning", () => {
    const prev = (globalThis as any).PerformanceObserver;
    const warn = vi.fn();

    class TestObserver {
      private cb: (list: { getEntries: () => Array<{ duration: number }> }) => void;

      constructor(cb: (list: { getEntries: () => Array<{ duration: number }> }) => void) {
        this.cb = cb;
      }

      observe(): void {
        this.cb({ getEntries: () => [{ duration: 120 }, { duration: 80 }] });
      }

      disconnect(): void {
        // no-op
      }
    }

    (globalThis as any).PerformanceObserver = TestObserver as any;

    const diagnostics = new DiagnosticsManager({ name: "kbio", version: "0", instance_id: "test" }, {});
    diagnostics.startLongTaskObserver({ enabled: true, warnThresholdMs: 100, onWarn: warn });
    const snapshot = diagnostics.getDiagnostics({
      privacy: privacyStub as any,
      transport: { queued: 0, sent: 0, failed: 0 }
    });

    expect(snapshot.performance?.long_task_count).toBe(2);
    expect(snapshot.performance?.long_task_total_ms).toBe(200);
    expect(snapshot.performance?.long_task_max_ms).toBe(120);
    expect(warn).toHaveBeenCalledTimes(1);

    if (prev) (globalThis as any).PerformanceObserver = prev;
  });
});
