// @vitest-environment jsdom
import { describe, expect, test, beforeEach, afterEach, vi } from "vitest";
import { MouseCollector } from "./MouseCollector";
import { resolveConfig } from "../internal/config";
import { PrivacyManager } from "../internal/privacyManager";
import { DiagnosticsManager } from "../internal/diagnosticsManager";

const baseConfig = resolveConfig({ app_id: "app_test", api_key: "sk_test_123", endpoint: "https://example" });

function createCollector(overrides?: Partial<typeof baseConfig.collectors.mouse>) {
  const privacy = new PrivacyManager(baseConfig);
  privacy.optIn("test");
  const diagnostics = new DiagnosticsManager({ name: "kbio", version: "0.0.0", instance_id: "test" }, {});
  const merged = {
    ...baseConfig.collectors.mouse,
    ...overrides,
    click_detection: { ...baseConfig.collectors.mouse.click_detection, ...(overrides?.click_detection ?? {}) },
    batch_aggregates: { ...baseConfig.collectors.mouse.batch_aggregates, ...(overrides?.batch_aggregates ?? {}) },
    extended_enabled: false
  };
  const collector = new MouseCollector(merged, privacy, diagnostics);
  collector.start();
  return { collector, privacy, diagnostics };
}

function dispatchMouse(type: string, coords: { x: number; y: number }, init?: MouseEventInit) {
  const ev = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    clientX: coords.x,
    clientY: coords.y,
    button: init?.button ?? 0
  });
  window.dispatchEvent(ev);
}

beforeEach(() => {
  (window as any).PointerEvent = undefined;
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("MouseCollector", () => {
  test("emits click_type for mouse left click", () => {
    const { collector } = createCollector({ sample_hz: 120, idle_threshold_ms: 1000 });

    dispatchMouse("mousedown", { x: 10, y: 10 }, { button: 0 });
    dispatchMouse("mouseup", { x: 10, y: 10 }, { button: 0 });

    const batch = collector.flush();
    collector.stop();

    expect(batch).toBeDefined();
    expect(batch?.gestures.length).toBe(1);
    expect(batch?.gestures[0][11]).toBe(1);
  });

  test("segments gestures when max duration exceeded", async () => {
    const { collector } = createCollector({
      sample_hz: 120,
      idle_threshold_ms: 1000,
      max_duration_ms: 5
    });

    dispatchMouse("mousedown", { x: 0, y: 0 }, { button: 0 });
    dispatchMouse("mousemove", { x: 10, y: 0 });
    await new Promise((r) => setTimeout(r, 10));
    dispatchMouse("mousemove", { x: 20, y: 0 });
    dispatchMouse("mouseup", { x: 20, y: 0 }, { button: 0 });

    const batch = collector.flush();
    collector.stop();

    expect(batch).toBeDefined();
    expect(batch?.gestures.length).toBe(2);
    expect(batch?.gestures[0][11]).toBe(0);
    expect(batch?.gestures[1][11]).toBe(1);
  });

  test("includes batch aggregates when enabled", () => {
    const { collector } = createCollector({
      sample_hz: 120,
      idle_threshold_ms: 1000,
      batch_aggregates: { enabled: true, max_gestures: 200 }
    });

    dispatchMouse("mousedown", { x: 0, y: 0 }, { button: 0 });
    dispatchMouse("mouseup", { x: 0, y: 0 }, { button: 0 });
    dispatchMouse("mousedown", { x: 5, y: 5 }, { button: 0 });
    dispatchMouse("mouseup", { x: 5, y: 5 }, { button: 0 });
    dispatchMouse("mousedown", { x: 10, y: 10 }, { button: 0 });
    dispatchMouse("mouseup", { x: 10, y: 10 }, { button: 0 });

    const batch = collector.flush();
    collector.stop();

    expect(batch).toBeDefined();
    expect(batch?.batch_aggregates).toBeDefined();
    expect(batch?.batch_aggregates?.gesture_count).toBe(3);
    expect(batch?.batch_aggregates?.click_count).toBe(3);
    expect(typeof batch?.batch_aggregates?.duration_ms_p50).toBe("number");
    expect(typeof batch?.batch_aggregates?.avg_velocity_p50).toBe("number");
  });
});
