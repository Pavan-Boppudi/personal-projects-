import type { DiagnosticsManager } from "../internal/diagnosticsManager";
import type { PrivacyManager } from "../internal/privacyManager";
import { uuidV4 } from "../internal/uuid";

// [origin_ts_ms, duration_ms, path_length_px, displacement_px, avg_velocity_px_ms, peak_velocity_px_ms,
//  peak_accel_px_ms2, jerk_energy, curvature_ratio, tremor, overshoot, click_type]
type GestureTuple = [number, number, number, number, number, number, number, number, number, number, number, number];

type GestureState = {
  originTsMs: number;
  startPerf: number;
  lastPerf: number;
  startX: number;
  startY: number;
  lastX: number;
  lastY: number;
  pathLength: number;
  peakVelocity: number;
  prevVelocity: number;
  peakAccel: number;
  prevAccel: number;
  jerkEnergy: number;
  sampleCount: number;
  lastAngle?: number;
  angleChangeSum: number;
  clickType: number; // 0..10
};

type DownState = {
  pointerType: "mouse" | "touch" | "pen";
  button: number;
  downTsMs: number;
  downPerf: number;
  downX: number;
  downY: number;
  maxDistance: number;
  longPressFired: boolean;
};

type ClickDetectionConfig = {
  tap_max_duration_ms: number;
  tap_max_movement_px: number;
  double_tap_max_gap_ms: number;
  double_tap_max_distance_px: number;
  long_press_min_ms: number;
  swipe_min_distance_px: number;
};

type BatchAggregatesConfig = { enabled: boolean; max_gestures: number };

type MouseConfig = {
  enabled: boolean;
  sample_hz: number;
  idle_threshold_ms: number;
  max_duration_ms: number;
  max_gestures: number;
  click_detection: ClickDetectionConfig;
  batch_aggregates: BatchAggregatesConfig;
  extended_enabled: boolean;
};

type MouseBatch = {
  batch_id: string;
  gestures: GestureTuple[];
  batch_aggregates?: Record<string, number>;
  dropped_gestures: number;
};

type Point = { x: number; y: number };

type TapState = { tsMs: number; x: number; y: number };

export class MouseCollector {
  private enabled: boolean;
  private sampleHz: number;
  private idleThresholdMs: number;
  private maxDurationMs: number;
  private maxGestures: number;
  private clickDetection: ClickDetectionConfig;
  private batchAggregates: BatchAggregatesConfig;
  private extendedEnabled: boolean;

  private gestures: GestureTuple[] = [];
  private current?: GestureState;
  private lastSamplePerf = 0;
  private idleTimer?: ReturnType<typeof setTimeout>;
  private remove?: () => void;
  private droppedGestures = 0;

  private down?: DownState;
  private longPressTimer?: ReturnType<typeof setTimeout>;
  private lastTap?: TapState;
  private primaryTouchPointerId?: number;
  private activeTouches = new Map<number, Point>();
  private multiTouchState?: {
    startDistance: number;
    startAngle: number;
    lastDistance: number;
    lastAngle: number;
  };

  constructor(input: MouseConfig, private privacy: PrivacyManager, private diagnostics: DiagnosticsManager) {
    this.enabled = input.enabled;
    this.sampleHz = input.sample_hz;
    this.idleThresholdMs = input.idle_threshold_ms;
    this.maxDurationMs = input.max_duration_ms;
    this.maxGestures = input.max_gestures;
    this.clickDetection = input.click_detection;
    this.batchAggregates = input.batch_aggregates;
    this.extendedEnabled = input.extended_enabled;
  }

  applyConfig(input: MouseConfig): void {
    const wasEnabled = this.enabled;
    this.enabled = input.enabled;
    this.sampleHz = input.sample_hz;
    this.idleThresholdMs = input.idle_threshold_ms;
    this.maxDurationMs = input.max_duration_ms;
    this.maxGestures = input.max_gestures;
    this.clickDetection = input.click_detection;
    this.batchAggregates = input.batch_aggregates;
    this.extendedEnabled = input.extended_enabled;
    if (wasEnabled !== this.enabled) {
      if (this.enabled) this.start();
      else this.stop();
    }
  }

  handleConsentChange(prev: "unknown" | "granted" | "denied", next: "unknown" | "granted" | "denied"): void {
    if (prev === next) return;
    if (next !== "granted") {
      this.clearAll("consent_revoked");
      return;
    }
    this.resetTransient();
  }

  start(): void {
    if (!this.enabled) return;
    if (typeof window === "undefined") return;
    if (this.remove) return;

    const shouldCollect = (target: EventTarget | null): boolean => {
      if (!this.enabled) return false;
      if (!this.privacy.isCollectionAllowed()) {
        this.privacy.incSuppression("mouse_suppressed_windows", 1);
        this.resetTransient();
        return false;
      }
      if (this.privacy.shouldSuppressTarget(target, "mouse")) {
        this.resetTransient();
        return false;
      }
      return true;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (!shouldCollect(e.target)) return;
      const point = extractPoint(e, true);
      if (!point) return;
      const nowPerf = perfNow();

      if (e.pointerType === "touch") {
        this.activeTouches.set(e.pointerId, point);
        if (this.activeTouches.size > 1) {
          if (!this.extendedEnabled) this.diagnostics.inc("mouse_multitouch_ignored", 1);
          this.updateMultiTouchState();
        }
        if (this.primaryTouchPointerId === undefined) this.primaryTouchPointerId = e.pointerId;
      }

      if (!this.current) {
        this.startGesture(point, nowPerf);
      }

      this.down = {
        pointerType: normalizePointerType(e.pointerType),
        button: typeof e.button === "number" ? e.button : 0,
        downTsMs: Date.now(),
        downPerf: nowPerf,
        downX: point.x,
        downY: point.y,
        maxDistance: 0,
        longPressFired: false
      };

      this.scheduleLongPress();
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!shouldCollect(e.target)) return;
      const point = extractPoint(e, true);
      if (!point) return;
      if (e.pointerType === "touch") {
        this.activeTouches.set(e.pointerId, point);
        if (this.activeTouches.size > 1) this.updateMultiTouchState();
        if (this.primaryTouchPointerId !== undefined && e.pointerId !== this.primaryTouchPointerId) {
          return;
        }
      }

      const nowPerf = perfNow();
      const minDelta = 1000 / Math.max(1, this.sampleHz);
      if (nowPerf - this.lastSamplePerf < minDelta) return;
      this.lastSamplePerf = nowPerf;

      this.touchIdleTimer();

      if (!this.current) {
        this.startGesture(point, nowPerf);
        return;
      }

      if (nowPerf - this.current.startPerf >= this.maxDurationMs) {
        this.endGesture(0);
        this.startGesture(point, nowPerf);
        return;
      }

      this.applyMoveSample(point, nowPerf);
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!shouldCollect(e.target)) return;
      const point = extractPoint(e, true);
      if (e.pointerType === "touch") {
        if (this.primaryTouchPointerId !== undefined && e.pointerId !== this.primaryTouchPointerId) {
          this.activeTouches.delete(e.pointerId);
          this.updateMultiTouchState();
          return;
        }
        if (point) {
          this.activeTouches.set(e.pointerId, point);
          if (this.activeTouches.size > 1) this.updateMultiTouchState();
        }
      }
      const clickType = this.classifyPointerUp(e, point);
      if (!this.current && this.down) {
        const startPoint = { x: this.down.downX, y: this.down.downY };
        this.startGesture(startPoint, this.down.downPerf);
      }
      this.endGesture(clickType, { allowShort: clickType !== 0 });
      this.resetPointerState();
    };

    const onPointerCancel = (e: PointerEvent) => {
      if (!shouldCollect(e.target)) return;
      if (e.pointerType === "touch") {
        if (this.primaryTouchPointerId !== undefined && e.pointerId !== this.primaryTouchPointerId) {
          this.activeTouches.delete(e.pointerId);
          this.updateMultiTouchState();
          return;
        }
      }
      this.endGesture(0);
      this.resetPointerState();
    };

    const onMouseDown = (e: MouseEvent) => {
      if (!shouldCollect(e.target)) return;
      const point = extractPoint(e, true);
      if (!point) return;
      const nowPerf = perfNow();
      if (!this.current) this.startGesture(point, nowPerf);
      this.down = {
        pointerType: "mouse",
        button: typeof e.button === "number" ? e.button : 0,
        downTsMs: Date.now(),
        downPerf: nowPerf,
        downX: point.x,
        downY: point.y,
        maxDistance: 0,
        longPressFired: false
      };
    };

    const onMouseMove = (e: MouseEvent) => {
      if (!shouldCollect(e.target)) return;
      const point = extractPoint(e, true);
      if (!point) return;

      const nowPerf = perfNow();
      const minDelta = 1000 / Math.max(1, this.sampleHz);
      if (nowPerf - this.lastSamplePerf < minDelta) return;
      this.lastSamplePerf = nowPerf;

      this.touchIdleTimer();

      if (!this.current) {
        this.startGesture(point, nowPerf);
        return;
      }

      if (nowPerf - this.current.startPerf >= this.maxDurationMs) {
        this.endGesture(0);
        this.startGesture(point, nowPerf);
        return;
      }

      this.applyMoveSample(point, nowPerf);
    };

    const onMouseUp = (e: MouseEvent) => {
      if (!shouldCollect(e.target)) return;
      const point = extractPoint(e, true);
      const clickType = this.classifyMouseUp(e);
      if (!this.current) {
        if (this.down) {
          const startPoint = { x: this.down.downX, y: this.down.downY };
          this.startGesture(startPoint, this.down.downPerf);
        } else if (point) {
          this.startGesture(point, perfNow());
        }
      }
      this.endGesture(clickType, { allowShort: clickType !== 0 });
      this.resetPointerState();
    };

    const onTouchStart = (e: TouchEvent) => {
      if (!shouldCollect(e.target)) return;
      const point = extractPoint(e, false);
      if (!point) return;
      const nowPerf = perfNow();
      if (!this.current) this.startGesture(point, nowPerf);
      this.down = {
        pointerType: "touch",
        button: 0,
        downTsMs: Date.now(),
        downPerf: nowPerf,
        downX: point.x,
        downY: point.y,
        maxDistance: 0,
        longPressFired: false
      };
      this.scheduleLongPress();
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!shouldCollect(e.target)) return;
      const point = extractPoint(e, false);
      if (!point) return;

      const nowPerf = perfNow();
      const minDelta = 1000 / Math.max(1, this.sampleHz);
      if (nowPerf - this.lastSamplePerf < minDelta) return;
      this.lastSamplePerf = nowPerf;

      this.touchIdleTimer();

      if (!this.current) {
        this.startGesture(point, nowPerf);
        return;
      }

      if (nowPerf - this.current.startPerf >= this.maxDurationMs) {
        this.endGesture(0);
        this.startGesture(point, nowPerf);
        return;
      }

      this.applyMoveSample(point, nowPerf);
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (!shouldCollect(e.target)) return;
      const point = extractPoint(e, true);
      const clickType = this.classifyTouchEnd(point);
      if (!this.current && this.down) {
        const startPoint = { x: this.down.downX, y: this.down.downY };
        this.startGesture(startPoint, this.down.downPerf);
      }
      this.endGesture(clickType, { allowShort: clickType !== 0 });
      this.resetPointerState();
    };

    const onWheel = (e: WheelEvent) => {
      if (!shouldCollect(e.target)) return;
      const point = extractPoint(e, true);
      if (!this.current && point) this.startGesture(point, perfNow());
      this.endGesture(4, { allowShort: true });
      this.resetPointerState();
    };

    // Prefer Pointer Events when available.
    if (typeof (window as any).PointerEvent === "function") {
      window.addEventListener("pointerdown", onPointerDown as any, { capture: true, passive: true });
      window.addEventListener("pointermove", onPointerMove as any, { capture: true, passive: true });
      window.addEventListener("pointerup", onPointerUp as any, { capture: true, passive: true });
      window.addEventListener("pointercancel", onPointerCancel as any, { capture: true, passive: true });
      window.addEventListener("wheel", onWheel as any, { capture: true, passive: true });
      this.remove = () => {
        window.removeEventListener("pointerdown", onPointerDown as any, { capture: true } as any);
        window.removeEventListener("pointermove", onPointerMove as any, { capture: true } as any);
        window.removeEventListener("pointerup", onPointerUp as any, { capture: true } as any);
        window.removeEventListener("pointercancel", onPointerCancel as any, { capture: true } as any);
        window.removeEventListener("wheel", onWheel as any, { capture: true } as any);
      };
    } else {
      window.addEventListener("mousedown", onMouseDown as any, { capture: true, passive: true });
      window.addEventListener("mousemove", onMouseMove as any, { capture: true, passive: true });
      window.addEventListener("mouseup", onMouseUp as any, { capture: true, passive: true });
      window.addEventListener("touchstart", onTouchStart as any, { capture: true, passive: true });
      window.addEventListener("touchmove", onTouchMove as any, { capture: true, passive: true });
      window.addEventListener("touchend", onTouchEnd as any, { capture: true, passive: true });
      window.addEventListener("touchcancel", onTouchEnd as any, { capture: true, passive: true });
      window.addEventListener("wheel", onWheel as any, { capture: true, passive: true });
      this.remove = () => {
        window.removeEventListener("mousedown", onMouseDown as any, { capture: true } as any);
        window.removeEventListener("mousemove", onMouseMove as any, { capture: true } as any);
        window.removeEventListener("mouseup", onMouseUp as any, { capture: true } as any);
        window.removeEventListener("touchstart", onTouchStart as any, { capture: true } as any);
        window.removeEventListener("touchmove", onTouchMove as any, { capture: true } as any);
        window.removeEventListener("touchend", onTouchEnd as any, { capture: true } as any);
        window.removeEventListener("touchcancel", onTouchEnd as any, { capture: true } as any);
        window.removeEventListener("wheel", onWheel as any, { capture: true } as any);
      };
    }

    const onPageHide = () => this.endGesture(0, { allowShort: true });
    window.addEventListener("pagehide", onPageHide);
    const prevRemove = this.remove;
    this.remove = () => {
      prevRemove?.();
      window.removeEventListener("pagehide", onPageHide);
    };
  }

  stop(): void {
    this.remove?.();
    this.remove = undefined;
    if (this.idleTimer) clearTimeout(this.idleTimer);
    this.idleTimer = undefined;
    this.clearAll("disabled");
  }

  flush(): MouseBatch | undefined {
    if (!this.enabled) return undefined;
    if (!this.gestures.length) return undefined;
    const out = this.gestures;
    this.gestures = [];
    const dropped = this.droppedGestures;
    this.droppedGestures = 0;
    const aggregates = this.computeBatchAggregates(out);
    return {
      batch_id: `kb_m_${uuidV4()}`,
      gestures: out,
      ...(aggregates ? { batch_aggregates: aggregates } : {}),
      dropped_gestures: dropped
    };
  }

  getBufferedGestures(): GestureTuple[] {
    if (!this.enabled) return [];
    return this.gestures.slice();
  }

  clearBuffer(): void {
    this.clearAll("transmission");
  }

  private touchIdleTimer(): void {
    if (this.idleTimer) clearTimeout(this.idleTimer);
    this.idleTimer = setTimeout(() => this.endGesture(0), this.idleThresholdMs);
  }

  private startGesture(point: Point, nowPerf: number): void {
    this.current = {
      originTsMs: Date.now(),
      startPerf: nowPerf,
      lastPerf: nowPerf,
      startX: point.x,
      startY: point.y,
      lastX: point.x,
      lastY: point.y,
      pathLength: 0,
      peakVelocity: 0,
      prevVelocity: 0,
      peakAccel: 0,
      prevAccel: 0,
      jerkEnergy: 0,
      sampleCount: 1,
      lastAngle: undefined,
      angleChangeSum: 0,
      clickType: 0
    };
  }

  private applyMoveSample(point: Point, nowPerf: number): void {
    if (!this.current) return;
    const dx = point.x - this.current.lastX;
    const dy = point.y - this.current.lastY;
    const dist = Math.hypot(dx, dy);
    const dt = Math.max(1, nowPerf - this.current.lastPerf);
    const v = dist / dt;
    const a = (v - this.current.prevVelocity) / dt;
    const jerk = Math.abs(a - this.current.prevAccel);

    this.current.pathLength += dist;
    this.current.peakVelocity = Math.max(this.current.peakVelocity, v);
    this.current.peakAccel = Math.max(this.current.peakAccel, Math.abs(a));
    this.current.jerkEnergy += jerk;
    this.current.prevVelocity = v;
    this.current.prevAccel = a;
    this.current.lastPerf = nowPerf;
    this.current.lastX = point.x;
    this.current.lastY = point.y;
    this.current.sampleCount += 1;

    if (this.down) {
      const downDist = Math.hypot(point.x - this.down.downX, point.y - this.down.downY);
      this.down.maxDistance = Math.max(this.down.maxDistance, downDist);
    }

    if (dist > 0) {
      const angle = Math.atan2(dy, dx);
      if (typeof this.current.lastAngle === "number") {
        this.current.angleChangeSum += angleDelta(this.current.lastAngle, angle);
      }
      this.current.lastAngle = angle;
    }
  }

  private endGesture(clickType: number, opts?: { allowShort?: boolean }): void {
    if (!this.current) return;
    const g = this.current;
    this.current = undefined;
    if (this.idleTimer) clearTimeout(this.idleTimer);
    this.idleTimer = undefined;

    const duration = Math.max(0, Math.floor(g.lastPerf - g.startPerf));
    const disp = Math.hypot(g.lastX - g.startX, g.lastY - g.startY);

    const allowShort = opts?.allowShort ?? false;
    if (!allowShort) {
      if (g.sampleCount < 2) {
        this.diagnostics.inc("mouse_gestures_dropped", 1);
        this.droppedGestures += 1;
        return;
      }
      if (g.pathLength < 5) {
        this.diagnostics.inc("mouse_gestures_dropped", 1);
        this.droppedGestures += 1;
        return;
      }
    }

    const avgV = duration > 0 ? g.pathLength / duration : 0;
    const curvature = disp > 0 ? g.pathLength / disp : 0;
    const tremor = duration > 0 ? g.jerkEnergy / duration : g.jerkEnergy;
    const overshoot = disp > 0 ? (g.pathLength - disp) / disp : 0;

    const tuple: GestureTuple = [
      g.originTsMs,
      duration,
      round2(g.pathLength),
      round2(disp),
      round4(avgV),
      round4(g.peakVelocity),
      round6(g.peakAccel),
      round6(g.jerkEnergy),
      round4(curvature),
      round4(Math.max(0, tremor)),
      round4(Math.max(0, overshoot)),
      clampInt(clickType, 0, 10)
    ];

    if (!isFiniteTuple(tuple)) {
      this.diagnostics.inc("mouse_gestures_dropped", 1);
      this.droppedGestures += 1;
      return;
    }

    this.pushGesture(tuple);
    this.diagnostics.inc("mouse_gestures_captured", 1);
  }

  private pushGesture(tuple: GestureTuple): void {
    if (this.gestures.length >= this.maxGestures) {
      this.gestures.shift();
      this.diagnostics.inc("mouse_gestures_dropped", 1);
      this.droppedGestures += 1;
    }
    this.gestures.push(tuple);
  }

  private classifyMouseUp(e: MouseEvent): number {
    const button = this.down?.button ?? e.button ?? 0;
    if (button === 2) return 2;
    if (button === 1) return 3;
    return 1;
  }

  private classifyPointerUp(e: PointerEvent, point?: Point | null): number {
    const type = normalizePointerType(e.pointerType);
    if (type === "mouse") {
      const button = this.down?.button ?? e.button ?? 0;
      if (button === 2) return 2;
      if (button === 1) return 3;
      return 1;
    }
    return this.classifyTouchEnd(point ?? null);
  }

  private classifyTouchEnd(point?: Point | null): number {
    const down = this.down;
    if (!down) return 0;
    const multiTouchType = this.classifyMultiTouch();
    if (multiTouchType !== 0) return multiTouchType;
    if (this.multiTouchState && !this.extendedEnabled) {
      this.diagnostics.inc("mouse_multitouch_ambiguous", 1);
      return 0;
    }

    const nowTs = Date.now();
    const duration = nowTs - down.downTsMs;
    const endPoint = point ?? { x: down.downX, y: down.downY };
    const endDist = Math.hypot(endPoint.x - down.downX, endPoint.y - down.downY);
    const maxDist = Math.max(down.maxDistance, endDist);

    if (maxDist >= this.clickDetection.swipe_min_distance_px) return 8;
    if (down.longPressFired || duration >= this.clickDetection.long_press_min_ms) return 7;

    if (duration <= this.clickDetection.tap_max_duration_ms && maxDist <= this.clickDetection.tap_max_movement_px) {
      if (this.lastTap) {
        const gap = nowTs - this.lastTap.tsMs;
        const tapDist = Math.hypot(this.lastTap.x - down.downX, this.lastTap.y - down.downY);
        if (gap <= this.clickDetection.double_tap_max_gap_ms && tapDist <= this.clickDetection.double_tap_max_distance_px) {
          this.lastTap = undefined;
          return 6;
        }
      }
      this.lastTap = { tsMs: nowTs, x: down.downX, y: down.downY };
      return 5;
    }

    return 0;
  }

  private updateMultiTouchState(): void {
    if (this.activeTouches.size < 2) return;
    const points = Array.from(this.activeTouches.values());
    const p1 = points[0];
    const p2 = points[1];
    const distance = Math.hypot(p2.x - p1.x, p2.y - p1.y);
    const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x);
    if (!this.multiTouchState) {
      this.multiTouchState = { startDistance: distance, startAngle: angle, lastDistance: distance, lastAngle: angle };
      return;
    }
    this.multiTouchState.lastDistance = distance;
    this.multiTouchState.lastAngle = angle;
  }

  private classifyMultiTouch(): number {
    if (!this.multiTouchState) return 0;
    if (!this.extendedEnabled) return 0;
    const { startDistance, lastDistance, startAngle, lastAngle } = this.multiTouchState;
    if (!Number.isFinite(startDistance) || !Number.isFinite(lastDistance) || startDistance <= 0) return 0;
    const scaleDelta = Math.abs(lastDistance - startDistance) / startDistance;
    const angleDeltaValue = angleDelta(startAngle, lastAngle);
    if (scaleDelta >= PINCH_MIN_SCALE_DELTA && scaleDelta >= angleDeltaValue / Math.PI) return 9;
    if (angleDeltaValue >= ROTATE_MIN_RAD) return 10;
    if (scaleDelta >= PINCH_MIN_SCALE_DELTA) return 9;
    return 0;
  }

  private scheduleLongPress(): void {
    if (!this.down) return;
    if (this.down.pointerType !== "touch") return;
    if (this.longPressTimer) clearTimeout(this.longPressTimer);
    this.longPressTimer = setTimeout(() => {
      if (!this.down) return;
      this.down.longPressFired = true;
    }, this.clickDetection.long_press_min_ms);
  }

  private resetPointerState(): void {
    if (this.longPressTimer) clearTimeout(this.longPressTimer);
    this.longPressTimer = undefined;
    this.down = undefined;
    this.primaryTouchPointerId = undefined;
    this.activeTouches.clear();
    this.multiTouchState = undefined;
  }

  private resetTransient(): void {
    if (this.idleTimer) clearTimeout(this.idleTimer);
    this.idleTimer = undefined;
    this.current = undefined;
    this.resetPointerState();
  }

  private clearAll(reason: string): void {
    this.resetTransient();
    if (this.gestures.length) this.diagnostics.inc(`mouse_cleared_${reason}`, 1);
    this.gestures = [];
    this.droppedGestures = 0;
  }

  private computeBatchAggregates(gestures: GestureTuple[]): Record<string, number> | undefined {
    if (!this.batchAggregates.enabled) return undefined;
    if (!gestures.length) return undefined;

    const max = Math.max(1, this.batchAggregates.max_gestures);
    const slice = gestures.slice(0, max);

    const durations: number[] = [];
    const avgVels: number[] = [];
    let clickCount = 0;

    for (const g of slice) {
      durations.push(g[1]);
      avgVels.push(g[4]);
      if (g[11] !== 0) clickCount += 1;
    }

    return {
      gesture_count: gestures.length,
      click_count: clickCount,
      duration_ms_p50: percentile(durations, 0.5),
      duration_ms_p90: percentile(durations, 0.9),
      avg_velocity_p50: percentile(avgVels, 0.5),
      avg_velocity_p90: percentile(avgVels, 0.9)
    };
  }
}

function extractPoint(e: PointerEvent | MouseEvent | TouchEvent, preferChanged: boolean): Point | null {
  if ((e as TouchEvent).touches !== undefined) {
    const te = e as TouchEvent;
    const list = preferChanged && te.changedTouches && te.changedTouches.length ? te.changedTouches : te.touches;
    if (list && list.length) {
      const t = list[0];
      return { x: t.clientX, y: t.clientY };
    }
  }
  if (typeof (e as MouseEvent).clientX === "number" && typeof (e as MouseEvent).clientY === "number") {
    return { x: (e as MouseEvent).clientX, y: (e as MouseEvent).clientY };
  }
  return null;
}

function normalizePointerType(input: string): "mouse" | "touch" | "pen" {
  if (input === "touch") return "touch";
  if (input === "pen") return "pen";
  return "mouse";
}

function perfNow(): number {
  try {
    return typeof performance !== "undefined" && typeof performance.now === "function" ? performance.now() : 0;
  } catch {
    return 0;
  }
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
function round4(n: number): number {
  return Math.round(n * 10_000) / 10_000;
}
function round6(n: number): number {
  return Math.round(n * 1_000_000) / 1_000_000;
}

function clampInt(value: number, min: number, max: number): number {
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

function angleDelta(a: number, b: number): number {
  const diff = Math.abs(b - a) % (Math.PI * 2);
  return diff > Math.PI ? Math.PI * 2 - diff : diff;
}

function isFiniteTuple(tuple: GestureTuple): boolean {
  for (const n of tuple) {
    if (!Number.isFinite(n)) return false;
  }
  return true;
}

function percentile(values: number[], p: number): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.floor(p * (sorted.length - 1))));
  const v = sorted[idx];
  return Number.isFinite(v) ? v : 0;
}

const PINCH_MIN_SCALE_DELTA = 0.2;
const ROTATE_MIN_RAD = Math.PI / 6;
