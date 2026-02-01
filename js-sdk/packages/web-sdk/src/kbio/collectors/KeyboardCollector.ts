import type { ResolvedConfig } from "../internal/config";
import type { DiagnosticsManager } from "../internal/diagnosticsManager";
import type { PrivacyManager } from "../internal/privacyManager";
import { SDK_VERSION } from "../constants";
import { sha256HexSync } from "../internal/sha256";
import { uuidV4 } from "../internal/uuid";

type ZoneType = "ALPHA" | "NUMBER" | "SPECIAL" | "MODIFIER" | "NAV_EDIT" | "SYMBOL_STD" | "SYMBOL_MATH";
type KeyData =
  | "upper"
  | "lower"
  | "digit"
  | "symbol"
  | "punctuation"
  | "bracket"
  | "quote"
  | "dash"
  | "equal"
  | "space"
  | "enter"
  | "backspace"
  | "delete"
  | "tab"
  | "escape"
  | "arrow"
  | "modifier"
  | "function"
  | string;
type InputSource = "STD" | "PAD" | "VIRTUAL" | "TOUCH";

enum KeystrokeFlags {
  NONE = 0,
  REPEAT = 1 << 0,
  COMPOSED = 1 << 1,
  UNTRUSTED = 1 << 2,
  MODIFIED = 1 << 3,
  CAPS_LOCK = 1 << 4,
  NUM_LOCK = 1 << 5,
  SCROLL_LOCK = 1 << 6
}

type KeystrokeEvent = [number, ZoneType, KeyData, number, number, number, number, InputSource, number];
type TimingSnapshot = [number, number | null, number];

type FieldKind = "text" | "email" | "tel" | "number" | "search" | "other" | "unknown";
type FieldContext = {
  field_id_hash: string;
  field_kind: FieldKind;
  focus_ts_ms: number;
  blur_ts_ms?: number;
  keystroke_count_bucket: string;
  backspace_count_bucket: string;
  paste_detected: boolean;
  autocomplete_present?: boolean;
  masked_input?: boolean;
};

type OrientationSnapshot = { ts_ms: number; alpha?: number; beta?: number; gamma?: number; absolute?: boolean };
type MotionSnapshot = {
  ts_ms: number;
  acc?: { x?: number; y?: number; z?: number };
  acc_g?: { x?: number; y?: number; z?: number };
  rotation?: { alpha?: number; beta?: number; gamma?: number };
  interval_ms?: number;
};
type AmbientLightSnapshot = { ts_ms: number; lux: number };
type ScreenOrientationSnapshot = { ts_ms: number; type?: string; angle?: number };

type KeyboardStateSnapshot = {
  ts_ms: number;
  caps_lock_on?: boolean;
  num_lock_on?: boolean;
  scroll_lock_on?: boolean;
  ime_active?: boolean;
  ime_language?: string | null;
  keyboard_layout?: string | null;
  keyboard_repeat_delay?: number | null;
  keyboard_repeat_rate?: number | null;
};

type KeyboardContext = {
  origin_ts_ms: number;
  init_perf_ms: number;
  page_load_ts_ms?: number;
  sdk_version: string;
  device_fingerprint_id?: string;
  network_fingerprint_id?: string;
  device?: {
    user_agent?: string;
    platform?: string;
    hardware_concurrency?: number;
    device_memory_gb?: number;
    max_touch_points?: number;
  };
  viewport?: {
    inner_width?: number;
    inner_height?: number;
    screen_width?: number;
    screen_height?: number;
    device_pixel_ratio?: number;
    color_depth?: number;
  };
  network?: {
    type?: string;
    effective_type?: string;
    rtt_ms?: number;
    downlink_mbps?: number;
    save_data?: boolean;
  };
  keyboard_defaults?: {
    layout?: string | null;
    ime_language?: string | null;
    spellcheck_default?: boolean;
    autocorrect_default?: boolean;
  };
  sensors_available?: {
    accelerometer?: boolean;
    gyroscope?: boolean;
    ambient_light?: boolean;
    orientation?: boolean;
  };
  battery?: { level?: number; charging?: boolean };
};

type KeyboardConfig = ResolvedConfig["collectors"]["keyboard"] & { include_user_agent?: boolean };

type KeyboardBatch = {
  batch_id: string;
  events: KeystrokeEvent[];
  dropped_events: number;
  timing_summary: Record<string, number>;
  timing?: TimingSnapshot[];
  field_contexts?: FieldContext[];
  sensors?: {
    orientation?: OrientationSnapshot[];
    motion?: MotionSnapshot[];
    ambient_light?: AmbientLightSnapshot[];
    screen_orientation?: ScreenOrientationSnapshot[];
  };
  state?: { snapshots: KeyboardStateSnapshot[]; a11y_navigation_hint?: boolean };
  assistive?: { inputtype_counts: Record<string, number> };
  diagnostics?: { counters: Record<string, number>; reasons: Record<string, number> };
  context?: KeyboardContext;
};

export class KeyboardCollector {
  private enabled: boolean;
  private maxEvents: number;
  private flushThreshold: number;
  private maxPendingKeydowns: number;

  private originTsMs: number;
  private initPerfMs: number;
  private context: KeyboardContext;
  private includeUserAgent: boolean;

  private timingEnabled: boolean;
  private fieldContextEnabled: boolean;
  private sensorsEnabled: boolean;
  private stateEnabled: boolean;
  private imeEnabled: boolean;
  private pasteEnabled: boolean;
  private perfMarks: boolean;
  private perfSampleRate: number;

  private events: KeystrokeEvent[] = [];
  private timing: TimingSnapshot[] = [];
  private eventStart = 0;
  private droppedEvents = 0;

  private pendingByCode = new Map<string, number>();
  private pendingOrder: string[] = [];
  private pendingHead = 0;

  private fieldContext?: FieldContextManager;
  private sensors?: SensorManager;
  private state?: KeyboardStateManager;
  private diagnostics = new KeyboardDiagnostics();

  private imeActive = false;
  private assistiveInputTypes: Record<string, number> = {};
  private a11yNavHint = false;
  private lastTabNavAtMs = 0;
  private lastPasteShortcutAtMs = 0;

  private remove?: () => void;
  private removeFocus?: () => void;
  private removeInput?: () => void;
  private removeComposition?: () => void;
  private removePaste?: () => void;
  private removeVisibility?: () => void;
  private longTaskObserver?: PerformanceObserver;
  private longTaskCount = 0;
  private longTaskMaxMs = 0;

  constructor(
    input: KeyboardConfig,
    private privacy: PrivacyManager,
    private diagnosticsManager: DiagnosticsManager,
    private onFlushRequested?: () => void
  ) {
    this.enabled = input.enabled;
    this.maxEvents = input.max_events;
    this.flushThreshold = Math.min(input.flush_threshold, input.max_events);
    this.maxPendingKeydowns = input.max_pending_keydowns;
    this.timingEnabled = input.timing.enabled;
    this.fieldContextEnabled = input.field_context.enabled;
    this.sensorsEnabled = input.sensors.enabled;
    this.stateEnabled = input.state.enabled;
    this.imeEnabled = input.ime.enabled;
    this.pasteEnabled = input.paste.enabled;
    this.perfMarks = input.diagnostics.perf_marks;
    this.perfSampleRate = input.diagnostics.sample_rate;
    this.includeUserAgent = input.include_user_agent ?? false;

    this.originTsMs = Date.now();
    this.initPerfMs = perfNow();
    this.context = buildKeyboardContext(this.originTsMs, this.initPerfMs, this.includeUserAgent);

    if (this.fieldContextEnabled) {
      this.fieldContext = new FieldContextManager(this.privacy, this.diagnostics, input.field_context.max_contexts);
    }
    if (this.sensorsEnabled) {
      this.sensors = new SensorManager(this.privacy, this.diagnostics, input.sensors);
    }
    if (this.stateEnabled) {
      this.state = new KeyboardStateManager(this.privacy, this.diagnostics, input.state);
    }
  }

  applyConfig(input: KeyboardConfig): void {
    const wasEnabled = this.enabled;
    const prevIncludeUserAgent = this.includeUserAgent;
    this.enabled = input.enabled;
    this.maxEvents = input.max_events;
    this.flushThreshold = Math.min(input.flush_threshold, input.max_events);
    this.maxPendingKeydowns = input.max_pending_keydowns;
    this.timingEnabled = input.timing.enabled;
    this.fieldContextEnabled = input.field_context.enabled;
    this.sensorsEnabled = input.sensors.enabled;
    this.stateEnabled = input.state.enabled;
    this.imeEnabled = input.ime.enabled;
    this.pasteEnabled = input.paste.enabled;
    this.perfMarks = input.diagnostics.perf_marks;
    this.perfSampleRate = input.diagnostics.sample_rate;
    this.includeUserAgent = input.include_user_agent ?? this.includeUserAgent;

    if (prevIncludeUserAgent !== this.includeUserAgent) {
      this.context = buildKeyboardContext(this.originTsMs, this.initPerfMs, this.includeUserAgent);
    }

    if (this.fieldContextEnabled) {
      if (!this.fieldContext) this.fieldContext = new FieldContextManager(this.privacy, this.diagnostics, input.field_context.max_contexts);
      else this.fieldContext.applyConfig(input.field_context.max_contexts);
    } else {
      this.fieldContext = undefined;
    }

    if (this.sensorsEnabled) {
      if (!this.sensors) this.sensors = new SensorManager(this.privacy, this.diagnostics, input.sensors);
      else this.sensors.applyConfig(input.sensors);
    } else {
      this.sensors?.stop();
      this.sensors = undefined;
    }

    if (this.stateEnabled) {
      if (!this.state) this.state = new KeyboardStateManager(this.privacy, this.diagnostics, input.state);
      else this.state.applyConfig(input.state);
    } else {
      this.state = undefined;
    }

    if (wasEnabled !== this.enabled) {
      if (this.enabled) this.start();
      else this.stop();
    }
  }

  start(): void {
    if (!this.enabled) return;
    if (typeof window === "undefined") return;
    if (this.remove) return;

    this.sensors?.start();
    this.state?.start();
    if (this.perfMarks && typeof PerformanceObserver !== "undefined") {
      try {
        const obs = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            const dur = safeNumber((entry as any).duration) ?? 0;
            this.longTaskCount += 1;
            this.longTaskMaxMs = Math.max(this.longTaskMaxMs, dur);
          }
        });
        obs.observe({ entryTypes: ["longtask"] as any });
        this.longTaskObserver = obs;
      } catch {
        // ignore
      }
    }

    const onKeyDown = (e: KeyboardEvent) => {
      this.safeExec("keydown_error", () => {
        if (!this.enabled) return;
        if (!this.privacy.isCollectionAllowed()) {
          this.privacy.incSuppression("keyboard_suppressed_events", 1);
          this.diagnostics.incReason("consent_denied", 1);
          return;
        }
        if (this.privacy.shouldSuppressTarget(e.target, "keyboard")) {
          this.diagnostics.incReason("suppressed_target", 1);
          return;
        }

        const perfStart = this.maybePerfStart();
        const code = safeCode(e);
        const zoneId = mapCodeToZoneId(code);
        const type = mapCodeToZoneType(code);
        const capsLockOn = safeGetModifierState(e, "CapsLock");
        const keyData = mapCodeToKeyData(code, type, e.shiftKey, capsLockOn);
        const source = mapInputSource(code, e);
        const flags = buildFlags(e, capsLockOn);
        const tsKeydown = perfNow();
        const pressure = computePressure(e, type);

        const evt: KeystrokeEvent = [zoneId, type, keyData, this.originTsMs, tsKeydown, 0, pressure, source, flags];
        const idx = this.pushEvent(evt);
        if (idx !== null && code) this.addPending(code, idx);

        if (this.timingEnabled && this.privacy.getCollectionTier() !== "minimal") {
          const tsEvent = safeEventTimestamp(e);
          const dateNow = Date.now();
          this.timing.push([tsKeydown, tsEvent, dateNow]);
        }

        if (this.fieldContext && this.privacy.getCollectionTier() !== "minimal") {
          this.fieldContext.handleKeydown(keyData, tsKeydown);
        }

        if (this.state && this.privacy.getCollectionTier() !== "minimal") {
          this.state.handleKeyEvent(e, tsKeydown, this.imeActive);
        }

        if (this.sensors && this.privacy.getCollectionTier() === "extended") {
          this.sensors.captureSnapshots(tsKeydown);
        }

        if (this.privacy.getCollectionTier() !== "minimal" && keyData === "tab") this.maybeSetA11yHint(tsKeydown);
        if (code === "KeyV" && (e.ctrlKey || e.metaKey)) this.lastPasteShortcutAtMs = tsKeydown;

        this.diagnosticsManager.inc("keyboard_events_captured", 1);
        this.maybePerfEnd(perfStart);
      });
    };

    const onKeyUp = (e: KeyboardEvent) => {
      this.safeExec("keyup_error", () => {
        if (!this.enabled) return;
        if (!this.privacy.isCollectionAllowed()) return;
        if (this.privacy.shouldSuppressTarget(e.target, "keyboard")) return;

        const code = safeCode(e);
        if (!code) return;
        const idx = this.pendingByCode.get(code);
        if (idx === undefined) return;
        const existing = this.events[idx];
        if (!existing) return;
        existing[5] = perfNow();
        this.pendingByCode.delete(code);
      });
    };

    const onFocusIn = (e: FocusEvent) => {
      this.safeExec("focusin_error", () => {
        if (!this.enabled || !this.fieldContextEnabled || !this.fieldContext) return;
        if (!this.privacy.isCollectionAllowed()) {
          this.privacy.incSuppression("keyboard_suppressed_events", 1);
          this.diagnostics.incReason("consent_denied", 1);
          return;
        }
        if (this.privacy.getCollectionTier() === "minimal") return;
        this.fieldContext.handleFocus(e.target, perfNow());
      });
    };

    const onFocusOut = (e: FocusEvent) => {
      this.safeExec("focusout_error", () => {
        if (!this.enabled || !this.fieldContextEnabled || !this.fieldContext) return;
        if (this.privacy.getCollectionTier() === "minimal") return;
        this.fieldContext.handleBlur(e.target, perfNow());
      });
    };

    const onBeforeInput = (e: Event) => {
      this.safeExec("beforeinput_error", () => {
        if (!this.enabled) return;
        if (!this.privacy.isCollectionAllowed()) return;
        if (this.privacy.shouldSuppressTarget((e as any).target, "keyboard")) return;
        if (this.privacy.getCollectionTier() === "minimal") return;
        const ie = e as InputEvent;
        const bucket = bucketInputType(ie.inputType);
        this.assistiveInputTypes[bucket] = (this.assistiveInputTypes[bucket] ?? 0) + 1;
        if (this.pasteEnabled && isPasteInputType(ie.inputType)) {
          this.fieldContext?.handlePaste("beforeinput", perfNow());
        }
      });
    };

    const onPaste = (e: ClipboardEvent) => {
      this.safeExec("paste_error", () => {
        if (!this.enabled || !this.pasteEnabled) return;
        if (!this.privacy.isCollectionAllowed()) return;
        if (this.privacy.shouldSuppressTarget(e.target, "keyboard")) return;
        if (this.privacy.getCollectionTier() === "minimal") return;
        const now = perfNow();
        const method = now - this.lastPasteShortcutAtMs < 600 ? "keyboard_shortcut" : "context_menu_or_other";
        this.fieldContext?.handlePaste(method, now);
        this.diagnostics.incCounter("paste_detected", 1);
      });
    };

    const onCompositionStart = (_e: CompositionEvent) => {
      this.safeExec("composition_start_error", () => {
        if (!this.enabled || !this.imeEnabled) return;
        if (!this.privacy.isCollectionAllowed()) return;
        if (this.privacy.getCollectionTier() === "minimal") return;
        this.imeActive = true;
        this.diagnostics.incCounter("ime_composition_start", 1);
      });
    };

    const onCompositionEnd = (_e: CompositionEvent) => {
      this.safeExec("composition_end_error", () => {
        if (!this.enabled || !this.imeEnabled) return;
        if (!this.privacy.isCollectionAllowed()) return;
        if (this.privacy.getCollectionTier() === "minimal") return;
        this.imeActive = false;
        this.diagnostics.incCounter("ime_composition_end", 1);
      });
    };

    const onVisibilityChange = () => {
      if (typeof document === "undefined") return;
      const hidden = document.visibilityState === "hidden";
      this.sensors?.setVisible(!hidden);
    };

    addEventListenerSafe(window, "keydown", onKeyDown, { capture: true, passive: true });
    addEventListenerSafe(window, "keyup", onKeyUp, { capture: true, passive: true });
    addEventListenerSafe(window, "focusin", onFocusIn, { capture: true, passive: true });
    addEventListenerSafe(window, "focusout", onFocusOut, { capture: true, passive: true });
    addEventListenerSafe(window, "beforeinput", onBeforeInput, { capture: true, passive: true });
    addEventListenerSafe(window, "paste", onPaste, { capture: true, passive: true });
    addEventListenerSafe(window, "compositionstart", onCompositionStart, { capture: true, passive: true });
    addEventListenerSafe(window, "compositionend", onCompositionEnd, { capture: true, passive: true });
    addEventListenerSafe(window, "visibilitychange", onVisibilityChange, { capture: true, passive: true });

    this.remove = () => {
      removeEventListenerSafe(window, "keydown", onKeyDown, { capture: true });
      removeEventListenerSafe(window, "keyup", onKeyUp, { capture: true });
    };
    this.removeFocus = () => {
      removeEventListenerSafe(window, "focusin", onFocusIn, { capture: true });
      removeEventListenerSafe(window, "focusout", onFocusOut, { capture: true });
    };
    this.removeInput = () => removeEventListenerSafe(window, "beforeinput", onBeforeInput, { capture: true });
    this.removePaste = () => removeEventListenerSafe(window, "paste", onPaste, { capture: true });
    this.removeComposition = () => {
      removeEventListenerSafe(window, "compositionstart", onCompositionStart, { capture: true });
      removeEventListenerSafe(window, "compositionend", onCompositionEnd, { capture: true });
    };
    this.removeVisibility = () => removeEventListenerSafe(window, "visibilitychange", onVisibilityChange, { capture: true });
  }

  stop(): void {
    this.remove?.();
    this.removeFocus?.();
    this.removeInput?.();
    this.removePaste?.();
    this.removeComposition?.();
    this.removeVisibility?.();
    this.remove = undefined;
    this.removeFocus = undefined;
    this.removeInput = undefined;
    this.removePaste = undefined;
    this.removeComposition = undefined;
    this.removeVisibility = undefined;

    this.pendingByCode.clear();
    this.pendingOrder = [];
    this.pendingHead = 0;
    this.sensors?.stop();
    this.state?.stop();
    try {
      this.longTaskObserver?.disconnect();
    } catch {
      // ignore
    }
    this.longTaskObserver = undefined;
  }

  flush(): KeyboardBatch | undefined {
    if (!this.enabled) return undefined;
    const events = this.events.slice(this.eventStart);
    if (!events.length) return undefined;

    const timing = this.timingEnabled && this.privacy.getCollectionTier() !== "minimal" ? this.timing.slice(this.eventStart) : undefined;
    this.events = [];
    this.timing = [];
    this.eventStart = 0;
    this.pendingByCode.clear();
    this.pendingOrder = [];
    this.pendingHead = 0;

    const dropped = this.droppedEvents;
    this.droppedEvents = 0;

    const timingSummary = buildTimingSummary(events);
    const fieldContexts = this.fieldContext?.drain();
    const sensors = this.sensors?.drainSnapshots();
    const state = this.state?.drainSnapshots(this.a11yNavHint);
    const assistive = Object.keys(this.assistiveInputTypes).length ? { inputtype_counts: { ...this.assistiveInputTypes } } : undefined;
    this.assistiveInputTypes = {};

    if (this.state) {
      const layout = this.state.getLayoutLabel();
      if (layout) this.context.keyboard_defaults = { ...(this.context.keyboard_defaults ?? {}), layout };
    }

    if (this.longTaskCount) {
      this.diagnostics.incCounter("longtask_count", this.longTaskCount);
      this.diagnostics.incCounter("longtask_max_ms", Math.round(this.longTaskMaxMs));
      this.longTaskCount = 0;
      this.longTaskMaxMs = 0;
    }
    const diag = this.diagnostics.flush();

    return {
      batch_id: `kb_k_${uuidV4()}`,
      events,
      dropped_events: dropped,
      timing_summary: timingSummary,
      timing,
      field_contexts: fieldContexts && fieldContexts.length ? fieldContexts : undefined,
      sensors,
      state,
      assistive,
      diagnostics: diag,
      context: this.context
    };
  }

  getBufferedEvents(): KeystrokeEvent[] {
    if (!this.enabled) return [];
    return this.events.slice(this.eventStart);
  }

  clearBuffer(): void {
    this.events = [];
    this.timing = [];
    this.eventStart = 0;
    this.droppedEvents = 0;
    this.pendingByCode.clear();
    this.pendingOrder = [];
    this.pendingHead = 0;
    const a11yHint = this.a11yNavHint;
    this.fieldContext?.drain();
    this.sensors?.drainSnapshots();
    this.state?.drainSnapshots(a11yHint);
    this.diagnostics.flush();
    this.assistiveInputTypes = {};
    this.a11yNavHint = false;
    this.lastTabNavAtMs = 0;
    this.lastPasteShortcutAtMs = 0;
  }

  private pushEvent(evt: KeystrokeEvent): number | null {
    const count = this.events.length - this.eventStart;
    if (count >= this.maxEvents) {
      this.diagnostics.incCounter("keyboard_events_dropped", 1);
      this.diagnosticsManager.inc("keyboard_events_dropped", 1);
      this.droppedEvents += 1;
      this.eventStart += 1;
      if (this.eventStart > 1024) {
        const shift = this.eventStart;
        const nextEvents = this.events.slice(shift);
        const nextTiming = this.timing.slice(shift);
        for (const [code, idx] of this.pendingByCode) {
          if (idx < shift) this.pendingByCode.delete(code);
          else this.pendingByCode.set(code, idx - shift);
        }
        this.events = nextEvents;
        this.timing = nextTiming;
        this.eventStart = 0;
      }
    }
    this.events.push(evt);
    if (count + 1 >= this.flushThreshold) {
      this.diagnostics.incCounter("keyboard_flush_requested", 1);
      this.onFlushRequested?.();
    }
    return this.events.length - 1;
  }

  private addPending(code: string, idx: number): void {
    if (!code) return;
    this.pendingByCode.set(code, idx);
    this.pendingOrder.push(code);
    if (this.pendingByCode.size <= this.maxPendingKeydowns) return;

    const oldest = this.pendingOrder[this.pendingHead];
    this.pendingHead += 1;
    if (oldest) this.pendingByCode.delete(oldest);
    this.diagnostics.incCounter("pending_keydowns_evicted", 1);

    if (this.pendingHead > 512) {
      this.pendingOrder = this.pendingOrder.slice(this.pendingHead);
      this.pendingHead = 0;
    }
  }

  private safeExec(code: string, fn: () => void): void {
    try {
      fn();
    } catch {
      this.diagnostics.incReason(code, 1);
      this.diagnosticsManager.recordError("keyboard_error", code);
    }
  }

  private maybePerfStart(): number | null {
    if (!this.perfMarks) return null;
    if (!shouldSample(this.perfSampleRate)) return null;
    return perfNow();
  }

  private maybePerfEnd(start: number | null): void {
    if (start === null) return;
    const durUs = Math.max(0, Math.round((perfNow() - start) * 1000));
    this.diagnostics.incCounter("perf_keydown_us", durUs);
  }

  private maybeSetA11yHint(ts: number): void {
    const delta = ts - this.lastTabNavAtMs;
    this.lastTabNavAtMs = ts;
    if (delta > 0 && delta < 1500) {
      const count = this.diagnostics.incCounter("tab_nav_burst", 1);
      if (count >= 3) this.a11yNavHint = true;
    }
  }
}

class FieldContextManager {
  private contexts = new Map<string, FieldContextInternal>();
  private changed = new Set<string>();
  private order: string[] = [];
  private orderHead = 0;
  private active?: FieldContextInternal;
  private activeEl?: Element;
  private activeSuppressed = false;

  constructor(private privacy: PrivacyManager, private diagnostics: KeyboardDiagnostics, private maxContexts: number) {}

  applyConfig(maxContexts: number): void {
    this.maxContexts = maxContexts;
  }

  handleFocus(target: EventTarget | null, nowPerf: number): void {
    if (!(target instanceof Element)) return;
    const reason = this.privacy.getTargetSuppressionReason(target);
    if (reason) {
      if (reason === "redacted_element") this.privacy.incSuppression("redacted_elements_seen", 1);
      this.privacy.incSuppression("keyboard_suppressed_events", 1);
      this.activeSuppressed = true;
      this.active = undefined;
      this.activeEl = undefined;
      this.diagnostics.incReason(`field_suppressed_${reason}`, 1);
      return;
    }

    const ctx = this.upsertContext(target, nowPerf);
    this.active = ctx;
    this.activeEl = target;
    this.activeSuppressed = false;
  }

  handleBlur(target: EventTarget | null, nowPerf: number): void {
    if (!this.active || !this.activeEl) return;
    if (target && target !== this.activeEl) return;
    this.active.blur_ts_ms = nowPerf;
    this.changed.add(this.active.field_id_hash);
    this.active = undefined;
    this.activeEl = undefined;
    this.activeSuppressed = false;
  }

  handleKeydown(keyData: KeyData, nowPerf: number): void {
    if (!this.active || this.activeSuppressed) return;
    this.active.keystrokes += 1;
    if (keyData === "backspace") this.active.backspaces += 1;
    this.active.last_ts_ms = nowPerf;
    this.changed.add(this.active.field_id_hash);
  }

  handlePaste(_method: string, nowPerf: number): void {
    if (!this.active || this.activeSuppressed) return;
    this.active.paste_detected = true;
    this.active.last_ts_ms = nowPerf;
    this.changed.add(this.active.field_id_hash);
  }

  drain(): FieldContext[] {
    const out: FieldContext[] = [];
    for (const id of this.changed) {
      const ctx = this.contexts.get(id);
      if (!ctx) continue;
      out.push({
        field_id_hash: ctx.field_id_hash,
        field_kind: ctx.field_kind,
        focus_ts_ms: ctx.focus_ts_ms,
        blur_ts_ms: ctx.blur_ts_ms,
        keystroke_count_bucket: bucketKeystrokes(ctx.keystrokes),
        backspace_count_bucket: bucketBackspaces(ctx.backspaces),
        paste_detected: ctx.paste_detected,
        autocomplete_present: ctx.autocomplete_present,
        masked_input: ctx.masked_input
      });
    }
    this.changed.clear();
    return out;
  }

  private upsertContext(el: Element, nowPerf: number): FieldContextInternal {
    const existing = this.findExisting(el);
    if (existing) {
      existing.focus_ts_ms = nowPerf;
      existing.blur_ts_ms = undefined;
      existing.last_ts_ms = nowPerf;
      this.changed.add(existing.field_id_hash);
      return existing;
    }

    const field_kind = detectFieldKind(el);
    const sig = buildFieldSignature(el, field_kind);
    const hash = truncateHash(sha256HexSync(sig), 24);
    const byHash = this.contexts.get(hash);
    if (byHash) {
      byHash.focus_ts_ms = nowPerf;
      byHash.blur_ts_ms = undefined;
      byHash.last_ts_ms = nowPerf;
      this.changed.add(byHash.field_id_hash);
      return byHash;
    }
    const autocomplete_present = hasAutocomplete(el);
    const masked_input = isPasswordLike(el);

    const ctx: FieldContextInternal = {
      field_id_hash: hash,
      field_kind,
      focus_ts_ms: nowPerf,
      blur_ts_ms: undefined,
      keystrokes: 0,
      backspaces: 0,
      paste_detected: false,
      autocomplete_present,
      masked_input,
      last_ts_ms: nowPerf
    };

    this.contexts.set(hash, ctx);
    this.order.push(hash);
    this.changed.add(hash);

    if (this.contexts.size > this.maxContexts) {
      const oldest = this.order[this.orderHead];
      this.orderHead += 1;
      if (oldest && this.contexts.delete(oldest)) {
        this.diagnostics.incCounter("field_contexts_evicted", 1);
      }
      if (this.orderHead > 256) {
        this.order = this.order.slice(this.orderHead);
        this.orderHead = 0;
      }
    }

    return ctx;
  }

  private findExisting(el: Element): FieldContextInternal | undefined {
    const override = safeAttr(el, "data-kbio-field-id");
    if (override) {
      const hash = truncateHash(sha256HexSync(override), 24);
      return this.contexts.get(hash);
    }
    return undefined;
  }
}

type FieldContextInternal = {
  field_id_hash: string;
  field_kind: FieldKind;
  focus_ts_ms: number;
  blur_ts_ms?: number;
  keystrokes: number;
  backspaces: number;
  paste_detected: boolean;
  autocomplete_present?: boolean;
  masked_input?: boolean;
  last_ts_ms: number;
};

class SensorManager {
  private enabled = true;
  private maxHz = 15;
  private orientationEnabled = true;
  private motionEnabled = true;
  private ambientEnabled = true;
  private screenOrientationEnabled = true;
  private lastSampleAt = 0;
  private visible = true;

  private orientation?: OrientationSnapshot;
  private motion?: MotionSnapshot;
  private ambient?: AmbientLightSnapshot;
  private screen?: ScreenOrientationSnapshot;

  private remove?: () => void;
  private removeScreen?: () => void;
  private ambientSensor?: any;

  private drained: {
    orientation: OrientationSnapshot[];
    motion: MotionSnapshot[];
    ambient_light: AmbientLightSnapshot[];
    screen_orientation: ScreenOrientationSnapshot[];
  } = { orientation: [], motion: [], ambient_light: [], screen_orientation: [] };

  constructor(private privacy: PrivacyManager, private diagnostics: KeyboardDiagnostics, cfg: KeyboardConfig["sensors"]) {
    this.applyConfig(cfg);
  }

  applyConfig(cfg: KeyboardConfig["sensors"]): void {
    this.enabled = cfg.enabled;
    this.maxHz = cfg.max_hz;
    this.orientationEnabled = cfg.orientation;
    this.motionEnabled = cfg.motion;
    this.ambientEnabled = cfg.ambient_light;
    this.screenOrientationEnabled = cfg.screen_orientation;
  }

  start(): void {
    if (!this.enabled) return;
    if (typeof window === "undefined") return;

    if (this.orientationEnabled) {
      const orientCtor = (globalThis as any).DeviceOrientationEvent;
      const hasPermissionGate = typeof orientCtor?.requestPermission === "function";
      if (hasPermissionGate) {
        this.diagnostics.incReason("sensor_orientation_permission_gated", 1);
      } else if (typeof orientCtor === "function") {
        const onOrientation = (e: DeviceOrientationEvent) => {
          if (!this.visible) return;
          this.orientation = {
            ts_ms: perfNow(),
            alpha: safeNumber(e.alpha),
            beta: safeNumber(e.beta),
            gamma: safeNumber(e.gamma),
            absolute: typeof e.absolute === "boolean" ? e.absolute : undefined
          };
        };
        addEventListenerSafe(window, "deviceorientation", onOrientation, { passive: true });
        this.remove = () => removeEventListenerSafe(window, "deviceorientation", onOrientation);
      } else {
        this.diagnostics.incReason("sensor_orientation_unsupported", 1);
      }
    }

    if (this.motionEnabled) {
      const motionCtor = (globalThis as any).DeviceMotionEvent;
      const hasPermissionGate = typeof motionCtor?.requestPermission === "function";
      if (hasPermissionGate) {
        this.diagnostics.incReason("sensor_motion_permission_gated", 1);
      } else if (typeof motionCtor === "function") {
        const onMotion = (e: DeviceMotionEvent) => {
          if (!this.visible) return;
          this.motion = {
            ts_ms: perfNow(),
            acc: { x: safeNumber(e.acceleration?.x), y: safeNumber(e.acceleration?.y), z: safeNumber(e.acceleration?.z) },
            acc_g: {
              x: safeNumber(e.accelerationIncludingGravity?.x),
              y: safeNumber(e.accelerationIncludingGravity?.y),
              z: safeNumber(e.accelerationIncludingGravity?.z)
            },
            rotation: { alpha: safeNumber(e.rotationRate?.alpha), beta: safeNumber(e.rotationRate?.beta), gamma: safeNumber(e.rotationRate?.gamma) },
            interval_ms: safeNumber(e.interval)
          };
        };
        addEventListenerSafe(window, "devicemotion", onMotion, { passive: true });
        const prevRemove = this.remove;
        this.remove = () => {
          prevRemove?.();
          removeEventListenerSafe(window, "devicemotion", onMotion);
        };
      } else {
        this.diagnostics.incReason("sensor_motion_unsupported", 1);
      }
    }

    if (this.ambientEnabled) {
      try {
        if (typeof (globalThis as any).AmbientLightSensor === "function") {
          const sensor = new (globalThis as any).AmbientLightSensor();
          sensor.addEventListener("reading", () => {
            if (!this.visible) return;
            const lux = safeNumber(sensor.illuminance);
            if (lux === undefined) return;
            this.ambient = { ts_ms: perfNow(), lux };
          });
          sensor.addEventListener("error", () => {
            this.diagnostics.incReason("sensor_ambient_light_error", 1);
            sensor.stop?.();
          });
          sensor.start?.();
          this.ambientSensor = sensor;
        } else {
          this.diagnostics.incReason("sensor_ambient_light_unsupported", 1);
        }
      } catch {
        this.diagnostics.incReason("sensor_ambient_light_error", 1);
      }
    }

    if (this.screenOrientationEnabled) {
      const onScreen = () => {
        if (!this.visible) return;
        this.screen = {
          ts_ms: perfNow(),
          type: (screen as any)?.orientation?.type,
          angle: safeNumber((screen as any)?.orientation?.angle)
        };
      };
      addEventListenerSafe(window, "orientationchange", onScreen, { passive: true });
      this.removeScreen = () => removeEventListenerSafe(window, "orientationchange", onScreen);
      if ((screen as any)?.orientation) {
        try {
          (screen as any).orientation.addEventListener?.("change", onScreen);
        } catch {
          // ignore
        }
      }
    }
  }

  stop(): void {
    this.remove?.();
    this.remove = undefined;
    this.removeScreen?.();
    this.removeScreen = undefined;
    try {
      this.ambientSensor?.stop?.();
    } catch {
      // ignore
    }
    this.ambientSensor = undefined;
  }

  setVisible(visible: boolean): void {
    this.visible = visible;
  }

  captureSnapshots(ts: number): void {
    if (!this.enabled) return;
    if (!this.visible) return;
    if (this.privacy.getCollectionTier() !== "extended") return;
    const minDelta = 1000 / Math.max(1, this.maxHz);
    if (ts - this.lastSampleAt < minDelta) return;
    this.lastSampleAt = ts;

    if (this.orientationEnabled && this.orientation) this.drained.orientation.push({ ...this.orientation, ts_ms: ts });
    if (this.motionEnabled && this.motion) this.drained.motion.push({ ...this.motion, ts_ms: ts });
    if (this.ambientEnabled && this.ambient) this.drained.ambient_light.push({ ...this.ambient, ts_ms: ts });
    if (this.screenOrientationEnabled && this.screen) this.drained.screen_orientation.push({ ...this.screen, ts_ms: ts });
  }

  drainSnapshots(): KeyboardBatch["sensors"] | undefined {
    const out: KeyboardBatch["sensors"] = {};
    if (this.drained.orientation.length) out.orientation = this.drained.orientation.splice(0);
    if (this.drained.motion.length) out.motion = this.drained.motion.splice(0);
    if (this.drained.ambient_light.length) out.ambient_light = this.drained.ambient_light.splice(0);
    if (this.drained.screen_orientation.length) out.screen_orientation = this.drained.screen_orientation.splice(0);
    if (!Object.keys(out).length) return undefined;
    return out;
  }
}

class KeyboardStateManager {
  private enabled = true;
  private maxSnapshots = 200;
  private snapshotIntervalMs = 5000;
  private lastSnapshotAt = 0;
  private snapshots: KeyboardStateSnapshot[] = [];
  private imeLanguage: string | null = null;
  private layoutLabel: string | null = null;
  private layoutReady = false;

  constructor(private privacy: PrivacyManager, private diagnostics: KeyboardDiagnostics, cfg: KeyboardConfig["state"]) {
    this.applyConfig(cfg);
    this.imeLanguage = safeNavigatorLanguage();
  }

  applyConfig(cfg: KeyboardConfig["state"]): void {
    this.enabled = cfg.enabled;
    this.maxSnapshots = cfg.max_snapshots;
    this.snapshotIntervalMs = cfg.snapshot_interval_ms;
  }

  start(): void {
    if (!this.enabled || this.layoutReady) return;
    void this.detectLayoutLabel();
  }

  stop(): void {}

  handleKeyEvent(e: KeyboardEvent, ts: number, imeActive: boolean): void {
    if (!this.enabled) return;
    if (this.privacy.getCollectionTier() === "minimal") return;
    const caps = safeGetModifierState(e, "CapsLock");
    const num = safeGetModifierState(e, "NumLock");
    const scroll = safeGetModifierState(e, "ScrollLock");
    const changed =
      caps !== this.lastSnapshot("caps_lock_on") || num !== this.lastSnapshot("num_lock_on") || scroll !== this.lastSnapshot("scroll_lock_on") ||
      imeActive !== this.lastSnapshot("ime_active");

    const intervalOk = this.snapshotIntervalMs > 0 && ts - this.lastSnapshotAt >= this.snapshotIntervalMs;
    if (!changed && !intervalOk) return;

    this.lastSnapshotAt = ts;
    const snap: KeyboardStateSnapshot = {
      ts_ms: ts,
      caps_lock_on: caps,
      num_lock_on: num,
      scroll_lock_on: scroll,
      ime_active: imeActive,
      ime_language: this.imeLanguage,
      keyboard_layout: this.layoutLabel,
      keyboard_repeat_delay: null,
      keyboard_repeat_rate: null
    };

    this.snapshots.push(snap);
    if (this.snapshots.length > this.maxSnapshots) {
      this.snapshots.shift();
      this.diagnostics.incCounter("keyboard_state_evicted", 1);
    }
  }

  drainSnapshots(a11yNavigationHint: boolean): { snapshots: KeyboardStateSnapshot[]; a11y_navigation_hint?: boolean } | undefined {
    if (!this.snapshots.length) return a11yNavigationHint ? { snapshots: [], a11y_navigation_hint: true } : undefined;
    const out = { snapshots: this.snapshots.splice(0) } as { snapshots: KeyboardStateSnapshot[]; a11y_navigation_hint?: boolean };
    if (a11yNavigationHint) out.a11y_navigation_hint = true;
    return out;
  }

  getLayoutLabel(): string | null {
    return this.layoutLabel;
  }

  private lastSnapshot<K extends keyof KeyboardStateSnapshot>(key: K): KeyboardStateSnapshot[K] | undefined {
    if (!this.snapshots.length) return undefined;
    return this.snapshots[this.snapshots.length - 1][key];
  }

  private async detectLayoutLabel(): Promise<void> {
    this.layoutReady = true;
    try {
      const nav: any = typeof navigator !== "undefined" ? navigator : undefined;
      if (!nav?.keyboard?.getLayoutMap) {
        this.diagnostics.incReason("layout_unsupported", 1);
        return;
      }
      const map = await nav.keyboard.getLayoutMap();
      const q = map.get("KeyQ");
      const w = map.get("KeyW");
      const z = map.get("KeyZ");
      const y = map.get("KeyY");
      if (q === "q" && w === "w" && z === "z") this.layoutLabel = "QWERTY";
      else if (q === "a" && w === "z") this.layoutLabel = "AZERTY";
      else if (z === "y" || y === "z") this.layoutLabel = "QWERTZ";
      else this.layoutLabel = "UNKNOWN";
    } catch {
      this.diagnostics.incReason("layout_map_error", 1);
    }
  }
}

class KeyboardDiagnostics {
  private counters: Record<string, number> = {};
  private reasons: Record<string, number> = {};
  private maxKeys = 64;

  incCounter(name: string, by = 1): number {
    if (!this.canTrack(this.counters, name)) return this.counters[name] ?? 0;
    this.counters[name] = (this.counters[name] ?? 0) + by;
    return this.counters[name];
  }

  incReason(code: string, by = 1): void {
    if (!this.canTrack(this.reasons, code)) return;
    this.reasons[code] = (this.reasons[code] ?? 0) + by;
  }

  flush(): { counters: Record<string, number>; reasons: Record<string, number> } {
    const out = { counters: { ...this.counters }, reasons: { ...this.reasons } };
    this.counters = {};
    this.reasons = {};
    return out;
  }

  private canTrack(obj: Record<string, number>, key: string): boolean {
    if (obj[key] !== undefined) return true;
    return Object.keys(obj).length < this.maxKeys;
  }
}

function buildKeyboardContext(originTsMs: number, initPerfMs: number, includeUserAgent: boolean): KeyboardContext {
  const ctx: KeyboardContext = {
    origin_ts_ms: originTsMs,
    init_perf_ms: initPerfMs,
    sdk_version: SDK_VERSION
  };

  try {
    if (typeof performance !== "undefined") {
      const timing = (performance as any).timing;
      if (timing && typeof timing.loadEventEnd === "number") ctx.page_load_ts_ms = timing.loadEventEnd;
    }
  } catch {
    // ignore
  }

  try {
    const nav: any = typeof navigator !== "undefined" ? navigator : undefined;
    if (nav) {
      const ua = typeof nav.userAgent === "string" ? nav.userAgent : undefined;
      ctx.device = {
        user_agent: includeUserAgent ? ua : undefined,
        platform: typeof nav.platform === "string" ? nav.platform : undefined,
        hardware_concurrency: safeNumber(nav.hardwareConcurrency),
        device_memory_gb: safeNumber(nav.deviceMemory),
        max_touch_points: safeNumber(nav.maxTouchPoints)
      };
      ctx.keyboard_defaults = {
        ime_language: safeNavigatorLanguage(),
        ...detectInputDefaults()
      };
      const motionCtor = (globalThis as any).DeviceMotionEvent;
      const orientCtor = (globalThis as any).DeviceOrientationEvent;
      ctx.sensors_available = {
        accelerometer: typeof motionCtor === "function" && typeof motionCtor?.requestPermission !== "function",
        gyroscope: typeof orientCtor === "function" && typeof orientCtor?.requestPermission !== "function",
        ambient_light: typeof (globalThis as any).AmbientLightSensor === "function",
        orientation: typeof orientCtor === "function"
      };
      const conn = nav.connection ?? nav.mozConnection ?? nav.webkitConnection;
      if (conn) {
        ctx.network = {
          type: typeof conn.type === "string" ? conn.type : undefined,
          effective_type: typeof conn.effectiveType === "string" ? conn.effectiveType : undefined,
          rtt_ms: safeNumber(conn.rtt),
          downlink_mbps: safeNumber(conn.downlink),
          save_data: typeof conn.saveData === "boolean" ? conn.saveData : undefined
        };
      }
    }
  } catch {
    // ignore
  }

  try {
    if (typeof window !== "undefined" && typeof screen !== "undefined") {
      ctx.viewport = {
        inner_width: safeNumber(window.innerWidth),
        inner_height: safeNumber(window.innerHeight),
        screen_width: safeNumber(screen.width),
        screen_height: safeNumber(screen.height),
        device_pixel_ratio: safeNumber((window as any).devicePixelRatio),
        color_depth: safeNumber((screen as any).colorDepth)
      };
    }
  } catch {
    // ignore
  }

  try {
    const nav: any = typeof navigator !== "undefined" ? navigator : undefined;
    if (nav?.getBattery) {
      void nav.getBattery().then((battery: any) => {
        ctx.battery = {
          level: safeNumber(battery?.level),
          charging: typeof battery?.charging === "boolean" ? battery.charging : undefined
        };
      });
    }
  } catch {
    // ignore
  }

  const uaForHash = includeUserAgent ? ctx.device?.user_agent : undefined;
  const deviceHashParts = [
    uaForHash,
    ctx.device?.platform,
    String(ctx.device?.hardware_concurrency ?? ""),
    String(ctx.device?.device_memory_gb ?? ""),
    String(ctx.device?.max_touch_points ?? ""),
    String(ctx.viewport?.screen_width ?? ""),
    String(ctx.viewport?.screen_height ?? ""),
    String(ctx.viewport?.color_depth ?? "")
  ].join("|");
  ctx.device_fingerprint_id = truncateHash(sha256HexSync(deviceHashParts), 24);

  const networkHashParts = [
    ctx.network?.type,
    ctx.network?.effective_type,
    String(ctx.network?.rtt_ms ?? ""),
    String(ctx.network?.downlink_mbps ?? ""),
    String(ctx.network?.save_data ?? "")
  ].join("|");
  ctx.network_fingerprint_id = truncateHash(sha256HexSync(networkHashParts), 24);

  return ctx;
}

function safeCode(e: KeyboardEvent): string {
  const c = (e as any).code;
  return typeof c === "string" ? c : "";
}

function safeEventTimestamp(e: KeyboardEvent): number | null {
  const t = (e as any).timeStamp;
  if (typeof t !== "number" || !Number.isFinite(t) || t <= 0) return null;
  return t;
}

function safeNumber(n: any): number | undefined {
  if (typeof n !== "number" || !Number.isFinite(n)) return undefined;
  return n;
}

function perfNow(): number {
  try {
    return typeof performance !== "undefined" && typeof performance.now === "function" ? performance.now() : 0;
  } catch {
    return 0;
  }
}

function safeGetModifierState(e: KeyboardEvent, key: "CapsLock" | "NumLock" | "ScrollLock"): boolean | undefined {
  try {
    return e.getModifierState(key);
  } catch {
    return undefined;
  }
}

function buildFlags(e: KeyboardEvent, capsLockOn?: boolean): number {
  let flags = KeystrokeFlags.NONE;
  if (e.repeat) flags |= KeystrokeFlags.REPEAT;
  if ((e as any).isComposing) flags |= KeystrokeFlags.COMPOSED;
  if (e.isTrusted === false) flags |= KeystrokeFlags.UNTRUSTED;
  if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) flags |= KeystrokeFlags.MODIFIED;
  if (capsLockOn) flags |= KeystrokeFlags.CAPS_LOCK;
  const num = safeGetModifierState(e, "NumLock");
  const scroll = safeGetModifierState(e, "ScrollLock");
  if (num) flags |= KeystrokeFlags.NUM_LOCK;
  if (scroll) flags |= KeystrokeFlags.SCROLL_LOCK;
  return flags;
}

function mapInputSource(code: string, e: KeyboardEvent): InputSource {
  const loc = (e as any).location;
  if (typeof loc === "number" && loc === (KeyboardEvent as any).DOM_KEY_LOCATION_NUMPAD) return "PAD";
  try {
    if (typeof navigator !== "undefined" && (navigator.maxTouchPoints ?? 0) > 0) return "TOUCH";
  } catch {
    // ignore
  }
  if (code.startsWith("Numpad")) return "PAD";
  if (typeof (navigator as any)?.virtualKeyboard !== "undefined") return "VIRTUAL";
  return "STD";
}

function computePressure(e: KeyboardEvent, type: ZoneType): number {
  if (type === "MODIFIER") return 0;
  const raw = (e as any).pressure ?? (e as any).force;
  if (typeof raw === "number" && Number.isFinite(raw)) return clamp(raw, 0, 1);
  return 0.5;
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

function mapCodeToKeyData(code: string, type: ZoneType, shift: boolean, capsLock?: boolean): KeyData {
  if (type === "ALPHA") {
    const upper = (shift ? 1 : 0) ^ (capsLock ? 1 : 0);
    return upper ? "upper" : "lower";
  }
  if (type === "NUMBER") {
    if (code.startsWith("Numpad")) return "digit";
    return shift ? "symbol" : "digit";
  }
  if (type === "MODIFIER") return code || "modifier";
  if (type === "NAV_EDIT") return NAV_EDIT_KEY_DATA[code] ?? "arrow";
  if (type === "SPECIAL") return SPECIAL_KEY_DATA[code] ?? "symbol";
  return "symbol";
}

function mapCodeToZoneType(code: string): ZoneType {
  if (!code) return "SPECIAL";
  if (code.startsWith("Key")) return "ALPHA";
  if (code.startsWith("Digit") || code.startsWith("Numpad")) return "NUMBER";
  if (MODIFIER_CODES.has(code)) return "MODIFIER";
  if (NAV_EDIT_CODES.has(code)) return "NAV_EDIT";
  if (MATH_SYMBOL_CODES.has(code)) return "SYMBOL_MATH";
  if (SPECIAL_CODES.has(code)) return "SPECIAL";
  return "SYMBOL_STD";
}

function mapCodeToZoneId(code: string): number {
  if (!code) return 11;
  return ZONE_BY_CODE[code] ?? 11;
}

function buildTimingSummary(events: KeystrokeEvent[]): Record<string, number> {
  const keydowns = events.map((e) => e[4]).filter((t) => t > 0).sort((a, b) => a - b);
  const holds = events.map((e) => e[5] - e[4]).filter((d) => d > 0);
  const inter: number[] = [];
  for (let i = 1; i < keydowns.length; i += 1) {
    inter.push(Math.max(0, keydowns[i] - keydowns[i - 1]));
  }
  return {
    avg_hold_ms: avg(holds),
    avg_inter_key_ms: avg(inter),
    keydown_count: keydowns.length
  };
}

function avg(arr: number[]): number {
  if (!arr.length) return 0;
  const sum = arr.reduce((a, b) => a + b, 0);
  return Math.round((sum / arr.length) * 100) / 100;
}

function bucketKeystrokes(n: number): string {
  if (n <= 0) return "0";
  if (n <= 5) return "1-5";
  if (n <= 20) return "6-20";
  if (n <= 50) return "21-50";
  return "51+";
}

function bucketBackspaces(n: number): string {
  if (n <= 0) return "0";
  if (n <= 2) return "1-2";
  if (n <= 10) return "3-10";
  return "11+";
}

function bucketInputType(inputType?: string | null): "composition" | "replacement" | "autofill" | "unknown" {
  const t = (inputType || "").toLowerCase();
  if (t.includes("composition")) return "composition";
  if (t.includes("replacement")) return "replacement";
  if (t.includes("autofill")) return "autofill";
  return "unknown";
}

function isPasteInputType(inputType?: string | null): boolean {
  return (inputType || "").toLowerCase().includes("paste");
}

function shouldSample(rate: number): boolean {
  if (rate <= 1) return true;
  return Math.floor(Math.random() * rate) === 0;
}

function safeNavigatorLanguage(): string | null {
  try {
    return typeof navigator !== "undefined" && typeof navigator.language === "string" ? navigator.language : null;
  } catch {
    return null;
  }
}

function detectInputDefaults(): { spellcheck_default?: boolean; autocorrect_default?: boolean } {
  try {
    if (typeof document === "undefined") return {};
    const input = document.createElement("input");
    const spell = typeof (input as any).spellcheck === "boolean" ? (input as any).spellcheck : undefined;
    const autocorrect = typeof (input as any).autocorrect === "string" ? (input as any).autocorrect : undefined;
    return { spellcheck_default: spell, autocorrect_default: autocorrect ? autocorrect !== "off" : undefined };
  } catch {
    return {};
  }
}

function detectFieldKind(el: Element): FieldKind {
  if (el instanceof HTMLInputElement) {
    const type = (el.type || "").toLowerCase();
    if (type === "text") return "text";
    if (type === "email") return "email";
    if (type === "tel") return "tel";
    if (type === "number") return "number";
    if (type === "search") return "search";
    if (type === "password") return "other";
    return "other";
  }
  if (el instanceof HTMLTextAreaElement) return "text";
  if ((el as any).isContentEditable) return "other";
  return "unknown";
}

function buildFieldSignature(el: Element, kind: FieldKind): string {
  const tag = el.tagName.toLowerCase();
  const override = safeAttr(el, "data-kbio-field-id");
  if (override) return `override|${override}`;
  const rect = safeRect(el);
  const w = rect ? bucketGeom(rect.width) : 0;
  const h = rect ? bucketGeom(rect.height) : 0;
  const index = findIndexAmongSameKind(el, tag, kind);
  const editable = (el as any).isContentEditable ? "1" : "0";
  return [tag, kind, String(w), String(h), String(index), editable].join("|");
}

function bucketGeom(n: number): number {
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.max(0, Math.round(n / 25) * 25);
}

function findIndexAmongSameKind(el: Element, tag: string, kind: FieldKind): number {
  try {
    if (typeof document === "undefined") return 0;
    const selector = tag === "input" ? "input" : tag === "textarea" ? "textarea" : "*";
    const nodes = Array.from(document.querySelectorAll(selector));
    let idx = 0;
    for (const n of nodes) {
      if (!(n instanceof Element)) continue;
      if (detectFieldKind(n) !== kind) continue;
      if (n === el) return idx;
      idx += 1;
    }
    return 0;
  } catch {
    return 0;
  }
}

function safeRect(el: Element): DOMRect | null {
  try {
    return el.getBoundingClientRect();
  } catch {
    return null;
  }
}

function isPasswordLike(el: Element): boolean {
  if (!(el instanceof HTMLInputElement)) return false;
  const type = (el.type || "").toLowerCase();
  if (type === "password") return true;
  const ac = (el.getAttribute("autocomplete") || "").toLowerCase();
  return ac === "current-password" || ac === "new-password";
}

function hasAutocomplete(el: Element): boolean {
  if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)) return false;
  return el.hasAttribute("autocomplete");
}

function safeAttr(el: Element, name: string): string | null {
  try {
    const v = el.getAttribute(name);
    return typeof v === "string" && v.length ? v : null;
  } catch {
    return null;
  }
}

function truncateHash(hex: string, n: number): string {
  if (!hex) return "";
  return hex.slice(0, Math.max(8, n));
}

function addEventListenerSafe(target: EventTarget, type: string, handler: EventListenerOrEventListenerObject, options?: any): void {
  try {
    const fn = (target as any).addEventListener;
    if (typeof fn === "function") fn.call(target, type, handler, options);
  } catch {
    // ignore
  }
}

function removeEventListenerSafe(target: EventTarget, type: string, handler: EventListenerOrEventListenerObject, options?: any): void {
  try {
    const fn = (target as any).removeEventListener;
    if (typeof fn === "function") fn.call(target, type, handler, options);
  } catch {
    // ignore
  }
}

const NAV_EDIT_KEY_DATA: Record<string, KeyData> = {
  Space: "space",
  Enter: "enter",
  NumpadEnter: "enter",
  Backspace: "backspace",
  Delete: "delete",
  Tab: "tab",
  Escape: "escape",
  ArrowUp: "arrow",
  ArrowDown: "arrow",
  ArrowLeft: "arrow",
  ArrowRight: "arrow"
};

const SPECIAL_KEY_DATA: Record<string, KeyData> = {
  Comma: "punctuation",
  Period: "punctuation",
  Semicolon: "punctuation",
  Slash: "punctuation",
  BracketLeft: "bracket",
  BracketRight: "bracket",
  Quote: "quote",
  Backquote: "quote",
  Minus: "dash",
  Equal: "equal"
};

const MODIFIER_CODES = new Set([
  "ShiftLeft",
  "ShiftRight",
  "ControlLeft",
  "ControlRight",
  "AltLeft",
  "AltRight",
  "MetaLeft",
  "MetaRight"
]);

const NAV_EDIT_CODES = new Set([
  "Space",
  "Enter",
  "NumpadEnter",
  "Backspace",
  "Delete",
  "Tab",
  "Escape",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight"
]);

const MATH_SYMBOL_CODES = new Set(["NumpadAdd", "NumpadSubtract", "NumpadMultiply", "NumpadDivide", "Minus", "Equal"]);
const SPECIAL_CODES = new Set(["Comma", "Period", "Semicolon", "Slash", "BracketLeft", "BracketRight", "Quote", "Backquote"]);

const ZONE_BY_CODE: Record<string, number> = (() => {
  const table: Record<number, string[]> = {
    1: ["KeyQ", "KeyA", "KeyZ", "Digit1", "Backquote"],
    2: ["KeyW", "KeyS", "KeyX", "Digit2"],
    3: ["KeyE", "KeyD", "KeyC", "Digit3"],
    4: ["KeyR", "KeyF", "KeyV", "Digit4"],
    5: ["KeyT", "KeyG", "KeyB", "Digit5"],
    6: ["KeyY", "KeyH", "KeyN", "Digit6"],
    7: ["KeyU", "KeyJ", "KeyM", "Digit7"],
    8: ["KeyI", "KeyK", "Comma", "Digit8"],
    9: ["KeyO", "KeyL", "Period", "Digit9"],
    10: ["KeyP", "Semicolon", "Slash", "Digit0", "Minus", "Equal", "BracketLeft", "BracketRight", "Backslash", "Quote"]
  };

  const out: Record<string, number> = {};
  for (const [zone, codes] of Object.entries(table)) {
    for (const code of codes) out[code] = Number(zone);
  }
  return out;
})();
