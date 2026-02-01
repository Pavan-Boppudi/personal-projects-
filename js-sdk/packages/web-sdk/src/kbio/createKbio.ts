import { SDK_NAME, SDK_VERSION, SCHEMA_VERSION } from "./constants";
import type {
  DegradationPolicy,
  DiagnosticsExportOptions,
  DiagnosticsExporter,
  Kbio,
  KbioAssessment,
  KbioConfig,
  KbioEventName,
  PersistedDiagnostics,
  SelfTestResult
} from "./types";
import { KbioError } from "./types";
import { AppEventManager } from "./appEvents/AppEventManager";
import { AssessmentClient } from "./assessment/AssessmentClient";
import { DeviceCollector } from "./collectors/DeviceCollector";
import { KeyboardCollector } from "./collectors/KeyboardCollector";
import { MouseCollector } from "./collectors/MouseCollector";
import { NetworkCollector } from "./collectors/NetworkCollector";
import { ExtensionManager } from "./extensions/ExtensionManager";
import { FingerprintClient } from "./fingerprint/FingerprintClient";
import { MultiTabCoordinator } from "./multitab/MultiTabCoordinator";
import { Emitter } from "./internal/emitter";
import { mergeInputConfig, resolveConfig } from "./internal/config";
import { sha256Hex } from "./internal/crypto";
import { detectCapabilities } from "./internal/capabilities";
import type { CapabilitySnapshot } from "./internal/capabilities";
import { createLogger } from "./internal/logger";
import { DiagnosticsManager } from "./internal/diagnosticsManager";
import { IdentityManager } from "./internal/identityManager";
import { PrivacyManager } from "./internal/privacyManager";
import { mergeMissingSignals } from "./internal/missingSignals";
import type { MissingSignal, MissingSignalReason } from "./internal/missingSignals";
import { DisabledQueueStore } from "./internal/disabledQueueStore";
import { IndexedDbQueueStore } from "./internal/indexedDbQueueStore";
import { MemoryQueueStore } from "./internal/memoryQueueStore";
import { makeQueueEntry, Transport } from "./internal/transport";
import { buildPayload } from "./internal/payloadBuilder";
import { utf8ByteLength } from "./internal/bytes";
import { uuidV4 } from "./internal/uuid";
import { clearPersistedDiagnostics, loadPersistedDiagnostics, savePersistedDiagnostics } from "./internal/diagnosticsPersistence";

export function createKbio(): Kbio {
  const emitter = new Emitter<KbioEventName>();
  const instanceId = uuidV4();

  let initialized = false;
  let initAtMs = 0;
  let pageLoadedAtMs = 0;
  let collectionWindowStartMs = 0;

  let resolvedConfig: ReturnType<typeof resolveConfig> | undefined;
  let baseResolvedConfig: ReturnType<typeof resolveConfig> | undefined;
  let identity: IdentityManager | undefined;
  let privacy: PrivacyManager | undefined;
  let diagnostics: DiagnosticsManager | undefined;
  let transport: Transport | undefined;
  let logger = createLogger({ debug: false });

  let keyboard: KeyboardCollector | undefined;
  let mouse: MouseCollector | undefined;
  let device: DeviceCollector | undefined;
  let network: NetworkCollector | undefined;
  let appEvents: AppEventManager | undefined;
  let extensions: ExtensionManager | undefined;
  let assessmentClient: AssessmentClient | undefined;
  let fingerprintClient: FingerprintClient | undefined;
  let multitab: MultiTabCoordinator | undefined;
  let baseConfigInput: KbioConfig | undefined;
  let currentPagePath = "";
  let diagnosticsExporter:
    | {
        cb: DiagnosticsExporter;
        options: Required<DiagnosticsExportOptions>;
        timer?: ReturnType<typeof setInterval>;
        windowStartMs: number;
        callsInWindow: number;
      }
    | undefined;
  let persistedDiagnosticsConfig: ReturnType<typeof resolveConfig>["diagnostics"]["persistence"] | undefined;
  let queueStoreType: "disabled" | "indexeddb" | "memory" | undefined;
  let longTaskConfig: { enabled: boolean; warnMs: number } | undefined;

  let ready: Promise<void> | undefined;
  let captureTimer: ReturnType<typeof setTimeout> | undefined;
  let captureTimerNextAt = 0;
  let captureTimerRemainingMs: number | undefined;
  let captureTimerPaused = false;
  let captureTimerRunning = false;
  let removeExitHandlers: (() => void) | undefined;
  let removeActionHandlers: (() => void) | undefined;
  let removeVisibilityHandlers: (() => void) | undefined;
  let removeNavigationHandlers: (() => void) | undefined;
  let isLeader = true;
  let lastFingerprintRevisionSent = 0;
  let keyboardFlushScheduled = false;
  let transmissionsDisabled = false;
  let transmissionChain: Promise<{ sent: number; failed: number }> = Promise.resolve({ sent: 0, failed: 0 });
  let capabilitySnapshot: CapabilitySnapshot | undefined;
  let capabilityMissingSignals: MissingSignal[] = [];
  let storageFallbackSignals: MissingSignal[] = [];
  let compatibilityState: CompatibilityState | undefined;
  let capabilityRefreshInFlight: Promise<void> | undefined;
  const warningLastEmitted = new Map<string, number>();
  const transportHooks: {
    onQueued?: (payloadId: string) => void;
    onSent?: (payloadId: string, status: number, latencyMs: number, responseText?: string) => void;
    onFailed?: (payloadId: string, error: string, status?: number) => void;
  } = {};

  function ensureInitialized(): asserts resolvedConfig is NonNullable<typeof resolvedConfig> {
    if (
      !initialized ||
      !resolvedConfig ||
      !identity ||
      !privacy ||
      !diagnostics ||
      !transport ||
      !keyboard ||
      !mouse ||
      !device ||
      !network ||
      !appEvents ||
      !multitab ||
      !extensions ||
      !assessmentClient ||
      !fingerprintClient
    ) {
      throw new KbioError({
        code: "NOT_INITIALIZED",
        message: "kbio.init(...) must be called before using this API.",
        recommended_action: "RETRY"
      });
    }
  }

  async function ensureReady(): Promise<void> {
    ensureInitialized();
    await (ready ?? Promise.resolve());
  }

  type TransmissionInput = {
    mode: "continuous" | "single_event";
    action?: string;
    actionTimestampMs?: number;
    flushTimeoutMs: number;
    keepalive: boolean;
  };

  type ModuleGate = { enabled: boolean; reason?: MissingSignalReason };
  type CompatibilityState = {
    policy: DegradationPolicy;
    effectiveConfig: ReturnType<typeof resolveConfig>;
    moduleGates: {
      keyboard: ModuleGate;
      mouse: ModuleGate;
      device: ModuleGate;
      network: ModuleGate;
      app_events: ModuleGate;
    };
    missingSignals: MissingSignal[];
    haltAssessments: boolean;
  };

  function getPagePath(): string {
    try {
      if (typeof window === "undefined") return "";
      return window.location?.pathname ?? "";
    } catch {
      return "";
    }
  }

  function shouldAutoSend(): boolean {
    if (!resolvedConfig) return false;
    return resolvedConfig.transport.mode !== "manual";
  }

  function disableTransmissions(reason: string): void {
    transmissionsDisabled = true;
    stopCaptureTimer();
    diagnostics?.recordError("transmissions_disabled", reason);
  }

  function normalizeDiagnosticsExportOptions(options?: DiagnosticsExportOptions): Required<DiagnosticsExportOptions> {
    const interval = Math.max(1000, Math.min(60_000, Math.floor(options?.interval_ms ?? 30_000)));
    const maxCalls = Math.max(1, Math.min(120, Math.floor(options?.max_calls_per_minute ?? 6)));
    return {
      interval_ms: interval,
      max_calls_per_minute: maxCalls,
      include_recent_errors: options?.include_recent_errors ?? true
    };
  }

  function clearDiagnosticsExporterTimer(): void {
    if (!diagnosticsExporter?.timer) return;
    clearInterval(diagnosticsExporter.timer);
    diagnosticsExporter.timer = undefined;
  }

  function scheduleDiagnosticsExporter(): void {
    clearDiagnosticsExporterTimer();
    if (!diagnosticsExporter) return;
    if (!diagnosticsExporter.options.interval_ms) return;
    diagnosticsExporter.timer = setInterval(() => {
      runDiagnosticsExporter();
    }, diagnosticsExporter.options.interval_ms);
  }

  function runDiagnosticsExporter(): void {
    if (!diagnosticsExporter || !diagnostics || !privacy || !transport || !resolvedConfig) return;
    if (!resolvedConfig.diagnostics.enabled) return;
    const now = Date.now();
    if (now - diagnosticsExporter.windowStartMs >= 60_000) {
      diagnosticsExporter.windowStartMs = now;
      diagnosticsExporter.callsInWindow = 0;
    }
    if (diagnosticsExporter.callsInWindow >= diagnosticsExporter.options.max_calls_per_minute) {
      diagnostics.inc("diagnostics_export_dropped_rate_limit", 1);
      return;
    }
    diagnosticsExporter.callsInWindow += 1;
    const snapshot = diagnostics.getDiagnostics({ privacy, transport: transport.getStats() });
    const exportSnapshot = diagnosticsExporter.options.include_recent_errors
      ? snapshot
      : { ...snapshot, recentErrors: [] };
    try {
      diagnosticsExporter.cb(exportSnapshot);
    } catch {
      diagnostics.inc("diagnostics_exporter_errors", 1);
    }
  }

  function configureDiagnosticsPersistence(): void {
    if (!diagnostics || !privacy || !resolvedConfig) return;
    persistedDiagnosticsConfig = resolvedConfig.diagnostics.persistence;
    if (!persistedDiagnosticsConfig.enabled) {
      diagnostics.setPersistHook(undefined);
      return;
    }
    diagnostics.setPersistHook((snapshot) => {
      const cfg = persistedDiagnosticsConfig;
      if (!cfg || !cfg.enabled) return;
      if (!privacy.isCollectionAllowed()) {
        diagnostics.inc("diagnostics_persist_blocked", 1);
        return;
      }
      const res = savePersistedDiagnostics(cfg, snapshot);
      if (!res.ok) {
        if (res.reason === "too_large") {
          diagnostics.inc("diagnostics_persist_too_large", 1);
        } else {
          diagnostics.inc("diagnostics_persist_blocked", 1);
        }
        return;
      }
      diagnostics.inc("diagnostics_persist_saved", 1);
    });
  }

  function configureLongTaskObserver(): void {
    if (!diagnostics || !privacy || !resolvedConfig) return;
    const tier = privacy.getCollectionTier();
    const enabled =
      resolvedConfig.diagnostics.enabled &&
      resolvedConfig.diagnostics.long_task_monitoring &&
      privacy.isCollectionAllowed() &&
      tier !== "minimal";
    const warnMs = resolvedConfig.diagnostics.long_task_warn_ms;
    if (longTaskConfig && longTaskConfig.enabled === enabled && longTaskConfig.warnMs === warnMs) return;
    longTaskConfig = { enabled, warnMs };
    diagnostics.startLongTaskObserver({
      enabled,
      warnThresholdMs: warnMs,
      onWarn: (maxMs) => {
        emitter.emit("warning", {
          code: "long_task_detected",
          max_ms: maxMs,
          threshold_ms: warnMs,
          recommended_action: "Review initialization and reduce collection tier if needed"
        });
      }
    });
  }

  function abortSignalForTimeout(timeoutMs?: number): { signal?: AbortSignal; cleanup: () => void } {
    if (!timeoutMs || timeoutMs <= 0) return { signal: undefined, cleanup: () => {} };
    if (typeof AbortController === "undefined") return { signal: undefined, cleanup: () => {} };
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), Math.max(0, timeoutMs));
    return { signal: controller.signal, cleanup: () => clearTimeout(timer) };
  }

  function isValidHttpEndpoint(value: string): boolean {
    if (!value || typeof value !== "string") return false;
    try {
      const url = new URL(value);
      return url.protocol === "http:" || url.protocol === "https:";
    } catch {
      return false;
    }
  }

  function evaluateCompatibility(
    config: ReturnType<typeof resolveConfig>,
    caps: CapabilitySnapshot
  ): CompatibilityState {
    const policy = config.compatibility.degradation_policy as DegradationPolicy;
    let effectiveConfig = config;

    if (policy === "collect_minimal" && config.privacy.collection_tier !== "minimal") {
      effectiveConfig = {
        ...config,
        privacy: { ...config.privacy, collection_tier: "minimal" }
      };
    }

    const moduleMissing: MissingSignal[] = [];

    const gateKeyboard = gateModule("keyboard", config.collectors.keyboard.enabled, caps.input.keyboard.available, moduleMissing);
    const gateMouse = gateModule(
      "mouse",
      config.collectors.mouse.enabled,
      caps.input.pointer.available || caps.input.touch.available,
      moduleMissing
    );
    const gateDevice = gateModule(
      "device",
      config.collectors.device.enabled,
      caps.graphics.canvas_2d.available || caps.graphics.webgl.available,
      moduleMissing
    );
    const gateNetwork = gateModule(
      "network",
      config.collectors.network.enabled,
      caps.network.resource_timing.available,
      moduleMissing
    );
    const gateApp = gateModule("app_events", true, true, moduleMissing);

    const hasInput = caps.input.keyboard.available || caps.input.pointer.available || caps.input.touch.available;
    const hasStorage = caps.storage.local_storage.available || caps.storage.indexed_db.available;
    const hasGraphics = caps.graphics.canvas_2d.available || caps.graphics.webgl.available;
    const hasNetwork = caps.network.resource_timing.available;
    const haltAssessments = policy === "halt" && (!hasInput || !hasStorage || !hasGraphics || !hasNetwork);

    return {
      policy,
      effectiveConfig,
      moduleGates: {
        keyboard: gateKeyboard,
        mouse: gateMouse,
        device: gateDevice,
        network: gateNetwork,
        app_events: gateApp
      },
      missingSignals: mergeMissingSignals(capabilityMissingSignals, storageFallbackSignals, moduleMissing),
      haltAssessments
    };
  }

  function gateModule(
    name: string,
    enabledByConfig: boolean,
    requirementsMet: boolean,
    missing: MissingSignal[]
  ): ModuleGate {
    if (!enabledByConfig) {
      missing.push({ name: `module.${name}`, reason: "DISABLED_BY_CONFIG" });
      return { enabled: false, reason: "DISABLED_BY_CONFIG" };
    }
    if (!requirementsMet) {
      missing.push({ name: `module.${name}`, reason: "UNAVAILABLE_OR_BLOCKED" });
      return { enabled: false, reason: "UNAVAILABLE_OR_BLOCKED" };
    }
    return { enabled: true };
  }

  async function refreshCapabilities(reason: "init" | "pageshow" | "update"): Promise<void> {
    if (capabilityRefreshInFlight) return capabilityRefreshInFlight;
    capabilityRefreshInFlight = detectCapabilities({ timeoutMs: 150 })
      .then((res) => {
        capabilitySnapshot = res.capabilities;
        capabilityMissingSignals = res.missing_signals ?? [];
        diagnostics?.setCapabilities(capabilitySnapshot);
        if (baseResolvedConfig) {
          applyRuntimeConfig(baseResolvedConfig);
          if (reason !== "update") emitCompatibilityWarnings(capabilitySnapshot);
        }
      })
      .catch((e) => {
        diagnostics?.recordError("capability_detection_failed", e instanceof Error ? e.message : "unknown");
      })
      .finally(() => {
        capabilityRefreshInFlight = undefined;
      });
    return capabilityRefreshInFlight;
  }

  function emitCompatibilityWarnings(caps: CapabilitySnapshot): void {
    if (!resolvedConfig || !resolvedConfig.diagnostics.debug) return;
    const warn = (key: string, payload: Record<string, unknown>) => {
      const now = Date.now();
      const last = warningLastEmitted.get(key) ?? 0;
      if (now - last < 300_000) return;
      warningLastEmitted.set(key, now);
      logger.warn(`compatibility_warning:${key}`, payload);
      emitter.emit("warning", { code: "compatibility_warning", ...payload });
    };

    if (!caps.storage.local_storage.available) {
      warn("storage.local_storage", {
        capability: "storage.local_storage",
        reason: caps.storage.local_storage.reason ?? "UNAVAILABLE_OR_BLOCKED",
        recommended_action: "Expect reduced persistence or set identity.storage='memory'"
      });
    }
    if (!caps.network.resource_timing.available) {
      warn("network.resource_timing", {
        capability: "network.resource_timing",
        reason: caps.network.resource_timing.reason ?? "UNAVAILABLE_OR_BLOCKED",
        recommended_action: "Expect reduced network fidelity or use collect_minimal"
      });
    }
    if (!caps.input.pointer.available && !caps.input.touch.available) {
      warn("input.pointer_touch", {
        capability: "input.pointer_touch",
        reason: "UNAVAILABLE_OR_BLOCKED",
        recommended_action: "Mouse gestures unavailable; expect reduced fidelity"
      });
    }
    if (!caps.graphics.canvas_2d.available && !caps.graphics.webgl.available) {
      warn("graphics.canvas_webgl", {
        capability: "graphics.canvas_webgl",
        reason: "UNAVAILABLE_OR_BLOCKED",
        recommended_action: "Device fingerprinting limited; consider collect_minimal"
      });
    }
  }

  function scheduleTransmission(input: TransmissionInput): Promise<{ sent: number; failed: number }> {
    if (transmissionsDisabled) {
      diagnostics?.inc("transmissions_blocked", 1);
      return Promise.resolve({ sent: 0, failed: 1 });
    }
    const run = () =>
      enqueueAndMaybeSend(input).catch(() => {
        diagnostics?.recordError("transmission_failed", "unknown");
        return { sent: 0, failed: 1 };
      });
    const next = transmissionChain.then(run, run);
    transmissionChain = next.then(
      () => ({ sent: 0, failed: 0 }),
      () => ({ sent: 0, failed: 0 })
    );
    return next;
  }

  function scheduleNextCapture(delayMs: number): void {
    if (!resolvedConfig) return;
    if (!captureTimerRunning) return;
    if (captureTimer) clearTimeout(captureTimer);
    const safeDelay = Math.max(0, Math.floor(delayMs));
    captureTimerNextAt = Date.now() + safeDelay;
    captureTimer = setTimeout(() => {
      captureTimer = undefined;
      if (!captureTimerRunning || !resolvedConfig) return;
      if (!captureTimerPaused) {
        void scheduleTransmission({ mode: "continuous", flushTimeoutMs: 2000, keepalive: false });
      }
      if (captureTimerRunning) scheduleNextCapture(resolvedConfig.transport.send_interval_ms);
    }, safeDelay);
  }

  function startCaptureTimer(): void {
    if (!resolvedConfig) return;
    if (!shouldAutoSend()) return;
    if (typeof window === "undefined") return;
    if (captureTimerRunning) return;
    captureTimerRunning = true;
    const interval = resolvedConfig.transport.send_interval_ms;
    const delay = captureTimerRemainingMs ?? interval;
    captureTimerRemainingMs = undefined;
    scheduleNextCapture(delay);
    if (typeof document !== "undefined" && document.visibilityState === "hidden") {
      pauseCaptureTimer();
    }
  }

  function stopCaptureTimer(): void {
    captureTimerRunning = false;
    captureTimerPaused = false;
    captureTimerRemainingMs = undefined;
    if (captureTimer) clearTimeout(captureTimer);
    captureTimer = undefined;
    captureTimerNextAt = 0;
  }

  function pauseCaptureTimer(): void {
    if (!captureTimerRunning || captureTimerPaused) return;
    captureTimerPaused = true;
    if (captureTimer) {
      captureTimerRemainingMs = Math.max(0, captureTimerNextAt - Date.now());
      clearTimeout(captureTimer);
      captureTimer = undefined;
    }
  }

  function resumeCaptureTimer(): void {
    if (!captureTimerRunning || !captureTimerPaused) return;
    captureTimerPaused = false;
    const delay = captureTimerRemainingMs ?? (resolvedConfig?.transport.send_interval_ms ?? 10_000);
    captureTimerRemainingMs = undefined;
    scheduleNextCapture(delay);
  }

  function restartCaptureTimer(): void {
    stopCaptureTimer();
    if (!resolvedConfig) return;
    if (!shouldAutoSend()) return;
    startCaptureTimer();
  }

  function attachVisibilityHandlers(): void {
    if (typeof document === "undefined") return;
    if (removeVisibilityHandlers) return;
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") pauseCaptureTimer();
      else resumeCaptureTimer();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    removeVisibilityHandlers = () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }

  function detachVisibilityHandlers(): void {
    removeVisibilityHandlers?.();
    removeVisibilityHandlers = undefined;
  }

  function applyRuntimeConfig(nextConfig: ReturnType<typeof resolveConfig>): void {
    if (
      !initialized ||
      !identity ||
      !privacy ||
      !diagnostics ||
      !transport ||
      !keyboard ||
      !mouse ||
      !device ||
      !network ||
      !appEvents ||
      !multitab ||
      !extensions
    ) {
      resolvedConfig = nextConfig;
      baseResolvedConfig = nextConfig;
      return;
    }
    baseResolvedConfig = nextConfig;
    if (capabilitySnapshot) {
      compatibilityState = evaluateCompatibility(nextConfig, capabilitySnapshot);
      resolvedConfig = compatibilityState.effectiveConfig;
    } else {
      compatibilityState = undefined;
      resolvedConfig = nextConfig;
    }
    logger = createLogger({ debug: resolvedConfig.diagnostics.debug });
    diagnostics.setEnabled(resolvedConfig.diagnostics.enabled);
    privacy.applyConfig(resolvedConfig);
    configureDiagnosticsPersistence();
    configureLongTaskObserver();
    assessmentClient?.applyConfig(resolvedConfig);
    fingerprintClient?.applyConfig(resolvedConfig);

    const mouseExtendedEnabled =
      resolvedConfig.privacy.collection_tier === "extended" && resolvedConfig.privacy.extended_mouse_ack === true;
    if (resolvedConfig.privacy.collection_tier === "extended" && !resolvedConfig.privacy.extended_mouse_ack) {
      diagnostics.inc("mouse_extended_ack_missing", 1);
    }

    keyboard.applyConfig({
      ...resolvedConfig.collectors.keyboard,
      enabled: compatibilityState?.moduleGates.keyboard.enabled ?? resolvedConfig.collectors.keyboard.enabled,
      include_user_agent: resolvedConfig.compatibility.include_user_agent
    });
    mouse.applyConfig({
      enabled: compatibilityState?.moduleGates.mouse.enabled ?? resolvedConfig.collectors.mouse.enabled,
      sample_hz: resolvedConfig.collectors.mouse.sample_hz,
      idle_threshold_ms: resolvedConfig.collectors.mouse.idle_threshold_ms,
      max_duration_ms: resolvedConfig.collectors.mouse.max_duration_ms,
      max_gestures: resolvedConfig.collectors.mouse.max_gestures,
      click_detection: resolvedConfig.collectors.mouse.click_detection,
      batch_aggregates: resolvedConfig.collectors.mouse.batch_aggregates,
      extended_enabled: mouseExtendedEnabled
    });
    device.applyConfig(
      { enabled: compatibilityState?.moduleGates.device.enabled ?? resolvedConfig.collectors.device.enabled },
      resolvedConfig.privacy.collection_tier,
      resolvedConfig.fingerprint,
      resolvedConfig.app_id
    );
    network.applyConfig({ enabled: compatibilityState?.moduleGates.network.enabled ?? resolvedConfig.collectors.network.enabled });
    appEvents.applyConfig(resolvedConfig.app_events);
    extensions.applyConfig(resolvedConfig.extensions);
    multitab.applyConfig(resolvedConfig.multitab, {
      identityStorageBlocked:
        resolvedConfig.identity.storage === "localstorage" && identity.getStorageType() !== "localstorage"
    });
    const multitabState = multitab.getState();
    const flushIntervalMs =
      multitabState.isLeader && multitabState.backoff
        ? Math.max(1000, resolvedConfig.transport.send_interval_ms * resolvedConfig.multitab.hidden_backoff_multiplier)
        : undefined;
    transport.setLeader(multitabState.isLeader, { flushIntervalMs });

    transport.applyConfig(resolvedConfig);
    restartCaptureTimer();
    attachCriticalActions();
    lastFingerprintRevisionSent = 0;
  }

  function handleNavigationChange(): void {
    if (!baseConfigInput) return;
    const nextPath = getPagePath();
    if (nextPath === currentPagePath) return;
    currentPagePath = nextPath;
    const nextResolved = resolveConfig(baseConfigInput, currentPagePath);
    applyRuntimeConfig(nextResolved);
  }

  function attachNavigationHandlers(): void {
    if (typeof window === "undefined") return;
    if (removeNavigationHandlers) return;
    const onNavigate = () => handleNavigationChange();
    window.addEventListener("popstate", onNavigate);
    window.addEventListener("hashchange", onNavigate);

    const historyRef = window.history as History & { __kbioPushState?: History["pushState"]; __kbioReplaceState?: History["replaceState"] };
    if (!historyRef.__kbioPushState) historyRef.__kbioPushState = historyRef.pushState;
    if (!historyRef.__kbioReplaceState) historyRef.__kbioReplaceState = historyRef.replaceState;
    const originalPush = historyRef.__kbioPushState;
    const originalReplace = historyRef.__kbioReplaceState;

    if (originalPush) {
      historyRef.pushState = function (...args: Parameters<History["pushState"]>) {
        const res = originalPush.apply(this, args);
        onNavigate();
        return res;
      };
    }

    if (originalReplace) {
      historyRef.replaceState = function (...args: Parameters<History["replaceState"]>) {
        const res = originalReplace.apply(this, args);
        onNavigate();
        return res;
      };
    }

    removeNavigationHandlers = () => {
      window.removeEventListener("popstate", onNavigate);
      window.removeEventListener("hashchange", onNavigate);
      if (originalPush) historyRef.pushState = originalPush;
      if (originalReplace) historyRef.replaceState = originalReplace;
    };
  }

  function detachNavigationHandlers(): void {
    removeNavigationHandlers?.();
    removeNavigationHandlers = undefined;
  }

  function attachExitHandlers(): void {
    if (typeof window === "undefined") return;
    if (removeExitHandlers) return;

    const onPageHide = () => {
      try {
        void scheduleTransmission({ mode: "continuous", flushTimeoutMs: 1500, keepalive: true });
      } catch {
        // ignore
      }
    };
    const onPageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      diagnostics?.inc("bfcache_restore", 1);
      resumeCaptureTimer();
      transport?.start();
      if (resolvedConfig?.compatibility.revalidate_on_pageshow) {
        void refreshCapabilities("pageshow");
      }
      configureLongTaskObserver();
    };
    const onFreeze = () => {
      try {
        void scheduleTransmission({ mode: "continuous", flushTimeoutMs: 1500, keepalive: true });
      } catch {
        // ignore
      }
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") onPageHide();
    };
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("pageshow", onPageShow);
    window.addEventListener("freeze", onFreeze as any);
    window.addEventListener("visibilitychange", onVisibilityChange);

    removeExitHandlers = () => {
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("pageshow", onPageShow);
      window.removeEventListener("freeze", onFreeze as any);
      window.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }

  function detachExitHandlers(): void {
    removeExitHandlers?.();
    removeExitHandlers = undefined;
  }

  function sanitizeActionName(name: string): string | null {
    if (!name) return null;
    const trimmed = name.trim();
    if (!trimmed) return null;
    const sanitized = trimmed.replace(/[^A-Za-z0-9_.-]/g, "_").slice(0, 128);
    return sanitized.length ? sanitized : null;
  }

  function actionMatchesUrl(action: { url?: string; url_pattern?: string | RegExp }): boolean {
    try {
      if (typeof window === "undefined") return true;
      const path = window.location?.pathname ?? "";
      if (action.url && typeof action.url === "string") {
        return path === action.url;
      }
      const pattern = action.url_pattern;
      if (pattern instanceof RegExp) return pattern.test(path);
      if (typeof pattern === "string" && pattern.length) {
        try {
          return new RegExp(pattern).test(path);
        } catch {
          return false;
        }
      }
      return true;
    } catch {
      return true;
    }
  }

  function attachCriticalActions(): void {
    removeActionHandlers?.();
    removeActionHandlers = undefined;
    if (typeof document === "undefined") return;
    if (!resolvedConfig) return;
    if (!resolvedConfig.critical_actions.length) return;

    const handlers: Array<() => void> = [];
    const seen = new Set<string>();

    for (const action of resolvedConfig.critical_actions) {
      const name = typeof action.name === "string" ? action.name : "";
      const selector = typeof action.selector === "string" ? action.selector : "";
      if (!name || !selector) {
        logger.warn("critical action missing name/selector", { name, selector });
        continue;
      }
      if (seen.has(name)) {
        logger.warn("duplicate critical action name", { name });
      } else {
        seen.add(name);
      }
      if (!actionMatchesUrl(action)) continue;

      const eventName = typeof action.event === "string" && action.event.length ? action.event : "click";

      let selectorValid = true;
      try {
        if (!document.querySelector(selector)) {
          logger.warn("critical action selector not found", { name, selector });
        }
      } catch {
        selectorValid = false;
        logger.warn("critical action selector invalid", { name, selector });
      }
      if (!selectorValid) continue;

      const listener = (ev: Event) => {
        try {
          const target = ev.target;
          if (!(target instanceof Element)) return;
          if (!target.closest(selector)) return;
          const safeName = sanitizeActionName(name);
          if (!safeName) return;
          void scheduleTransmission({
            mode: "single_event",
            action: safeName,
            actionTimestampMs: Date.now(),
            flushTimeoutMs: 3000,
            keepalive: false
          });
        } catch {
          // ignore
        }
      };
      document.addEventListener(eventName, listener, { capture: true, passive: true } as any);
      handlers.push(() => document.removeEventListener(eventName, listener, { capture: true } as any));
    }

    removeActionHandlers = () => handlers.forEach((h) => h());
  }

  async function enqueueAndMaybeSend(input: TransmissionInput): Promise<{ sent: number; failed: number }> {
    ensureInitialized();
    await ensureReady();

    if (!privacy.isCollectionAllowed()) {
      diagnostics.inc("blocked_by_consent", 1);
      return { sent: 0, failed: 0 };
    }

    // Ensure device snapshot is ready (best-effort, async).
    await device.ensureCollected().catch(() => {});

    const telemetry: Record<string, unknown> = {};
    const dropped_counts: Record<string, number> = {};
    const event_counts: Record<string, number> = {};

    const kb = keyboard.flush();
    if (kb) {
      telemetry.keyboard = kb;
      event_counts.keyboard = kb.events.length;
      if (kb.dropped_events) dropped_counts.keyboard = kb.dropped_events;
    }

    const ms = mouse.flush();
    if (ms) {
      telemetry.mouse = ms;
      event_counts.mouse = ms.gestures.length;
      if (ms.dropped_gestures) dropped_counts.mouse = ms.dropped_gestures;
    }

    const dev = device.flush();
    if (dev) telemetry.device = dev;

    const net = network.flush();
    if (net) telemetry.network = net;

    const app = appEvents.flush();
    if (app) {
      telemetry.app = app;
      event_counts.app = app.events.length;
      if (app.dropped_events) dropped_counts.app = app.dropped_events;
    }

    const ext = extensions.buildTelemetry();
    if (ext) telemetry.extensions = ext;

    if (dev && fingerprintClient) {
      const rev = (dev as any)?.signals?.collection_meta?.revision ?? 0;
      if (rev > lastFingerprintRevisionSent) {
        lastFingerprintRevisionSent = rev;
        const fingerprintPayload = buildFingerprintPayload({ config: resolvedConfig, identity, device: dev, privacy, instanceId });
        void fingerprintClient.upload(fingerprintPayload);
      }
    }

    const windowEnd = Date.now();
    const collectionWindow = { start_ms: collectionWindowStartMs, end_ms: windowEnd };
    const collectionDurationMs = Math.max(0, collectionWindow.end_ms - collectionWindow.start_ms);
    collectionWindowStartMs = windowEnd;

    const diagnosticsBlock = buildDiagnosticsPayloadBlock(diagnostics, initAtMs);

    const consentMissing = buildConsentMissingSignals();
    const missingSignals = mergeMissingSignals(
      compatibilityState?.missingSignals,
      dev?.missing_signals,
      net?.missing_signals,
      consentMissing
    );

    const payloadSkeleton = buildPayload({
      config: resolvedConfig,
      instanceId,
      identity,
      privacy,
      mode: input.mode,
      action: input.action,
      action_timestamp_ms: input.actionTimestampMs,
      page_loaded_at_ms: pageLoadedAtMs,
      collection_window: collectionWindow,
      collection_duration_ms: collectionDurationMs,
      telemetry,
      capabilities: capabilitySnapshot,
      missing_signals: missingSignals.length ? missingSignals : undefined,
      include_user_agent: resolvedConfig.compatibility.include_user_agent,
      diagnostics: diagnosticsBlock,
      integrity: {
        byte_size: 0,
        event_counts,
        dropped_counts
      },
      transport: {
        attempt: 0
      }
    }).payload;

    const body = finalizePayloadAndSerialize(payloadSkeleton);
    const payloadId = (payloadSkeleton as any).payload_id as string;
    const sha = await sha256Hex(body);

    const entry = makeQueueEntry({ payloadId, body, createdAtMs: windowEnd, sha256: sha });
    const enq = await transport.enqueue(entry);
    if (!enq.ok) {
      diagnostics.recordError("enqueue_failed", enq.reason);
      emitter.emit("error", { code: "enqueue_failed", reason: enq.reason });
      return { sent: 0, failed: 1 };
    }

    // For multitab leader mode, only leader flushes the shared queue.
    if (resolvedConfig.multitab.enabled && !isLeader) {
      const allowCritical = resolvedConfig.multitab.allow_non_leader_critical_flush && input.mode === "single_event";
      if (!allowCritical) {
        diagnostics.inc("flush_deferred_to_leader", 1);
        return { sent: 0, failed: 0 };
      }
    }

    const res = await transport.flush({ timeoutMs: input.flushTimeoutMs, keepalive: input.keepalive });
    return res;
  }

  function scheduleKeyboardFlush(): void {
    if (keyboardFlushScheduled) return;
    keyboardFlushScheduled = true;
    setTimeout(() => {
      keyboardFlushScheduled = false;
      if (!initialized) return;
      void scheduleTransmission({ mode: "continuous", flushTimeoutMs: 2000, keepalive: false });
    }, 0);
  }

  function buildConsentMissingSignals(): MissingSignal[] {
    if (!privacy || privacy.isCollectionAllowed()) return [];
    const missing: MissingSignal[] = [];
    const gates = compatibilityState?.moduleGates;
    const add = (name: string, enabled = true) => {
      if (!enabled) return;
      missing.push({ name: `module.${name}`, reason: "CONSENT_DENIED" });
    };
    if (gates) {
      add("keyboard", gates.keyboard.enabled);
      add("mouse", gates.mouse.enabled);
      add("device", gates.device.enabled);
      add("network", gates.network.enabled);
      add("app_events", gates.app_events.enabled);
    } else {
      add("keyboard");
      add("mouse");
      add("device");
      add("network");
      add("app_events");
    }
    return missing;
  }

  async function sendSelfTestPing(timeoutMs: number): Promise<{ ok: boolean; details?: string }> {
    if (!resolvedConfig || !identity || !privacy) return { ok: false, details: "not_initialized" };
    if (transmissionsDisabled) return { ok: false, details: "transmissions_disabled" };
    if (resolvedConfig.multitab.enabled && !isLeader && !resolvedConfig.multitab.allow_non_leader_critical_flush) {
      return { ok: false, details: "not_leader" };
    }
    if (typeof fetch === "undefined") return { ok: false, details: "fetch_unavailable" };

    const now = Date.now();
    const payloadSkeleton = buildPayload({
      config: resolvedConfig,
      instanceId,
      identity,
      privacy,
      mode: "single_event",
      action: "self_test",
      action_timestamp_ms: now,
      page_loaded_at_ms: pageLoadedAtMs,
      collection_window: { start_ms: now, end_ms: now },
      collection_duration_ms: 0,
      telemetry: {},
      include_user_agent: resolvedConfig.compatibility.include_user_agent,
      integrity: { byte_size: 0 },
      transport: { attempt: 0 }
    }).payload;

    const body = finalizePayloadAndSerialize(payloadSkeleton);
    const payloadId = (payloadSkeleton as any).payload_id as string;
    const sha = await sha256Hex(body);
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      "X-Idempotency-Key": payloadId,
      "X-Kbio-Attempt": "0",
      "X-Kbio-Body-Sha256": sha,
      Authorization: `Bearer ${resolvedConfig.api_key}`
    };

    const { signal, cleanup } = abortSignalForTimeout(timeoutMs);
    try {
      const res = await fetch(
        resolvedConfig.endpoint,
        {
          method: "POST",
          headers,
          body,
          keepalive: true,
          signal
        } as any
      );
      if (res.status >= 200 && res.status < 300) return { ok: true };
      return { ok: false, details: `http_${res.status}` };
    } catch (e) {
      const msg = e instanceof Error ? e.message : "ping_failed";
      return { ok: false, details: msg };
    } finally {
      cleanup();
    }
  }

  const api: Kbio = {
    init(config: KbioConfig) {
      if (initialized) {
        api.updateConfig(config);
        return;
      }

      baseConfigInput = config;
      currentPagePath = getPagePath();
      resolvedConfig = resolveConfig(baseConfigInput, currentPagePath);
      baseResolvedConfig = resolvedConfig;
      logger = createLogger({ debug: resolvedConfig.diagnostics.debug });

      initAtMs = Date.now();
      pageLoadedAtMs = Date.now();
      collectionWindowStartMs = pageLoadedAtMs;
      lastFingerprintRevisionSent = 0;
      transmissionsDisabled = false;
      transmissionChain = Promise.resolve({ sent: 0, failed: 0 });

      identity = new IdentityManager({ storage: resolvedConfig.identity.storage });
      storageFallbackSignals = [];
      const identityStorageBlocked =
        resolvedConfig.identity.storage === "localstorage" && identity.getStorageType() !== "localstorage";
      if (identityStorageBlocked) {
        storageFallbackSignals.push({ name: "identity.storage", reason: "UNAVAILABLE_OR_BLOCKED" });
      }
      privacy = new PrivacyManager(resolvedConfig);

      diagnostics = new DiagnosticsManager({ name: SDK_NAME, version: SDK_VERSION, instance_id: instanceId }, capabilitySnapshot ?? {});
      diagnostics.setEnabled(resolvedConfig.diagnostics.enabled);
      configureDiagnosticsPersistence();
      configureLongTaskObserver();

      const mouseExtendedEnabled =
        resolvedConfig.privacy.collection_tier === "extended" && resolvedConfig.privacy.extended_mouse_ack === true;
      if (resolvedConfig.privacy.collection_tier === "extended" && !resolvedConfig.privacy.extended_mouse_ack) {
        diagnostics.inc("mouse_extended_ack_missing", 1);
      }

      keyboard = new KeyboardCollector(
        {
          ...resolvedConfig.collectors.keyboard,
          include_user_agent: resolvedConfig.compatibility.include_user_agent
        },
        privacy,
        diagnostics,
        scheduleKeyboardFlush
      );
      mouse = new MouseCollector(
        {
          enabled: resolvedConfig.collectors.mouse.enabled,
          sample_hz: resolvedConfig.collectors.mouse.sample_hz,
          idle_threshold_ms: resolvedConfig.collectors.mouse.idle_threshold_ms,
          max_duration_ms: resolvedConfig.collectors.mouse.max_duration_ms,
          max_gestures: resolvedConfig.collectors.mouse.max_gestures,
          click_detection: resolvedConfig.collectors.mouse.click_detection,
          batch_aggregates: resolvedConfig.collectors.mouse.batch_aggregates,
          extended_enabled: mouseExtendedEnabled
        },
        privacy,
        diagnostics
      );
      device = new DeviceCollector({ enabled: resolvedConfig.collectors.device.enabled }, privacy, diagnostics, {
        fingerprint: resolvedConfig.fingerprint,
        app_id: resolvedConfig.app_id
      });
      network = new NetworkCollector({ enabled: resolvedConfig.collectors.network.enabled }, privacy, diagnostics);
      appEvents = new AppEventManager(resolvedConfig.app_events, privacy, diagnostics);
      extensions = new ExtensionManager(resolvedConfig.extensions, {
        privacy,
        diagnostics,
        identity,
        sdk: { name: SDK_NAME, version: SDK_VERSION, instance_id: instanceId },
        getCapabilities: () => capabilitySnapshot,
        getPagePath: () => currentPagePath
      });
      assessmentClient = new AssessmentClient(resolvedConfig, identity, privacy);
      fingerprintClient = new FingerprintClient(resolvedConfig, logger, diagnostics, privacy);

      const store =
        resolvedConfig.transport.queue_storage === "disabled"
          ? ((queueStoreType = "disabled"), new DisabledQueueStore())
          : resolvedConfig.transport.queue_storage === "indexeddb" && typeof window !== "undefined"
            ? ((queueStoreType = "indexeddb"), new IndexedDbQueueStore())
            : ((queueStoreType = "memory"), new MemoryQueueStore());

      if (resolvedConfig.transport.queue_storage === "indexeddb" && queueStoreType !== "indexeddb") {
        storageFallbackSignals.push({ name: "transport.queue_storage", reason: "UNAVAILABLE_OR_BLOCKED" });
      }

      transportHooks.onQueued = (payloadId) => {
        diagnostics?.inc("payloads_queued", 1);
        emitter.emit("payload_queued", { payload_id: payloadId });
      };
      transportHooks.onSent = (payloadId, status, latencyMs, responseText) => {
        diagnostics?.inc("payloads_sent", 1);
        network?.recordEndpointRttMs(latencyMs);
        emitter.emit("payload_sent", { payload_id: payloadId, status });
        const assessment = tryParseAssessment(responseText);
        if (assessment) emitter.emit("assessment_received", assessment);
      };
      transportHooks.onFailed = (payloadId, error, status) => {
        diagnostics?.inc("payloads_failed", 1);
        diagnostics?.recordError("transport_send_failed", `${error}${status ? ` (${status})` : ""}`);
        emitter.emit("payload_failed", { payload_id: payloadId, error, status });
        if (status === 401 || error === "http_401") {
          disableTransmissions("unauthorized");
        }
      };

      transport = new Transport(resolvedConfig, logger, store, transportHooks);

      multitab = new MultiTabCoordinator(resolvedConfig.multitab, {
        diagnostics,
        identity,
        identityStorageBlocked
      });
      multitab.start((state) => {
        isLeader = state.isLeader;
        const flushIntervalMs =
          state.isLeader && state.backoff
            ? Math.max(1000, resolvedConfig.transport.send_interval_ms * resolvedConfig.multitab.hidden_backoff_multiplier)
            : undefined;
        transport?.setLeader(state.isLeader, { flushIntervalMs });
        emitter.emit("leader_changed", { leader: state.isLeader, role: state.role, channel: state.channel });
      });

      initialized = true;

      ready = transport
        .init()
        .catch((e) => {
          // IndexedDB can fail in some environments; fall back to memory queue.
          diagnostics?.recordError("queue_init_failed", e instanceof Error ? e.message : "queue_init_failed");
          if (resolvedConfig?.transport.queue_storage === "indexeddb") {
            storageFallbackSignals.push({ name: "transport.queue_storage", reason: "THREW" });
            transport = new Transport(resolvedConfig, logger, new MemoryQueueStore(), transportHooks);
            return transport.init();
          }
        })
        .then(() => refreshCapabilities("init"))
        .then(() => {
          keyboard?.start();
          mouse?.start();
          transport?.start();
          extensions?.start();
        }) as Promise<void>;

      attachExitHandlers();
      attachVisibilityHandlers();
      attachNavigationHandlers();
      attachCriticalActions();
      restartCaptureTimer();

      if (!initialized) initialized = true;
    },

    updateConfig(partialConfig: Partial<KbioConfig>) {
      ensureInitialized();
      const ignoredKeys: string[] = [];
      const sanitized: Partial<KbioConfig> = { ...partialConfig };
      if (sanitized.app_id !== undefined) {
        ignoredKeys.push("app_id");
        delete sanitized.app_id;
      }
      if (sanitized.api_key !== undefined) {
        ignoredKeys.push("api_key");
        delete sanitized.api_key;
      }
      if (sanitized.endpoint !== undefined) {
        ignoredKeys.push("endpoint");
        delete sanitized.endpoint;
      }

      if (!baseConfigInput) {
        baseConfigInput = { app_id: resolvedConfig.app_id, api_key: resolvedConfig.api_key, endpoint: resolvedConfig.endpoint };
      }
      baseConfigInput = mergeInputConfig(baseConfigInput, sanitized);
      currentPagePath = getPagePath();
      const nextResolved = resolveConfig(baseConfigInput, currentPagePath);
      applyRuntimeConfig(nextResolved);
      if (capabilitySnapshot) emitCompatibilityWarnings(capabilitySnapshot);

      if (ignoredKeys.length) emitter.emit("warning", { code: "update_config_ignored_keys", ignored: ignoredKeys });
    },

    destroy() {
      if (!initialized) return;
      detachExitHandlers();
      detachVisibilityHandlers();
      detachNavigationHandlers();
      removeActionHandlers?.();
      removeActionHandlers = undefined;

      stopCaptureTimer();

      clearDiagnosticsExporterTimer();
      diagnosticsExporter = undefined;
      diagnostics?.stopLongTaskObserver();
      diagnostics?.setPersistHook(undefined);

      multitab?.stop();
      multitab = undefined;

      keyboard?.stop();
      mouse?.stop();
      extensions?.stop();

      transport?.stop();
      transport = undefined;

      identity = undefined;
      privacy = undefined;
      diagnostics = undefined;
      keyboard = undefined;
      mouse = undefined;
      device = undefined;
      network = undefined;
      appEvents = undefined;
      extensions = undefined;
      assessmentClient = undefined;
      fingerprintClient = undefined;
      resolvedConfig = undefined;
      baseResolvedConfig = undefined;
      baseConfigInput = undefined;
      currentPagePath = "";
      ready = undefined;
      capabilitySnapshot = undefined;
      capabilityMissingSignals = [];
      storageFallbackSignals = [];
      compatibilityState = undefined;
      capabilityRefreshInFlight = undefined;
      persistedDiagnosticsConfig = undefined;
      longTaskConfig = undefined;
      queueStoreType = undefined;
      initialized = false;
    },

    identify(input) {
      ensureInitialized();
      identity.identify(input);
    },

    clearIdentity() {
      ensureInitialized();
      identity.clearIdentity();
    },

    getIdentity() {
      ensureInitialized();
      return identity.getSnapshot();
    },

    setConsent(consent, source) {
      ensureInitialized();
      const prev = privacy.getConsentSnapshot().state;
      const next = privacy.setConsent(consent, source);
      mouse?.handleConsentChange(prev, next);
      diagnostics.inc("consent_changes", 1);
      configureLongTaskObserver();
      if (prev !== next) emitter.emit("consent_changed", privacy.getConsentSnapshot());
    },

    getConsent() {
      ensureInitialized();
      return privacy.getConsentSnapshot();
    },

    async optOut(reason) {
      ensureInitialized();
      await ensureReady();
      const prev = privacy.getConsentSnapshot().state;
      const next = privacy.optOut(reason ?? "optOut");
      mouse?.handleConsentChange(prev, next);
      diagnostics.inc("consent_changes", 1);
      configureLongTaskObserver();
      emitter.emit("consent_changed", privacy.getConsentSnapshot());
      await transport.clearQueue();
      await identity.reset(true);
    },

    optIn(source) {
      ensureInitialized();
      const prev = privacy.getConsentSnapshot().state;
      const next = privacy.optIn(source);
      mouse?.handleConsentChange(prev, next);
      diagnostics.inc("consent_changes", 1);
      configureLongTaskObserver();
      if (prev !== next) emitter.emit("consent_changed", privacy.getConsentSnapshot());
    },

    async reset() {
      ensureInitialized();
      await ensureReady();
      await transport.clearQueue();
      await identity.reset(false);
      const prev = privacy.getConsentSnapshot().state;
      privacy.resetForMode(resolvedConfig);
      const next = privacy.getConsentSnapshot().state;
      mouse?.handleConsentChange(prev, next);
      diagnostics.inc("resets", 1);
      configureLongTaskObserver();
      emitter.emit("consent_changed", privacy.getConsentSnapshot());
    },

    track(name, props) {
      ensureInitialized();
      appEvents.track(name, props);
    },

    setEventAllowlist(input) {
      ensureInitialized();
      appEvents.setAllowlist(input);
    },

    registerExtension(module) {
      ensureInitialized();
      return extensions.register(module);
    },

    async flush(options) {
      ensureInitialized();
      await ensureReady();
      return await scheduleTransmission({ mode: "continuous", flushTimeoutMs: options?.timeoutMs ?? 5000, keepalive: false });
    },

    async getAssessment(options) {
      ensureInitialized();
      await ensureReady();
      if (compatibilityState?.haltAssessments) {
        diagnostics?.recordError("assessment_blocked", "compatibility_degraded");
        emitter.emit("warning", {
          code: "assessment_blocked",
          reason: "compatibility_degraded",
          recommended_action: "CHALLENGE"
        });
        throw new KbioError({
          code: "COMPATIBILITY_BLOCKED",
          message: "Assessment blocked due to missing critical capabilities.",
          recommended_action: "CHALLENGE"
        });
      }
      const assessment = await assessmentClient.getAssessment({
        forceFlush: options?.forceFlush
          ? async () => {
              await api.flush({ timeoutMs: 4000 });
            }
          : undefined,
        action: options?.action,
        timeoutMs: options?.timeoutMs,
        cacheTtlMs: options?.cacheTtlMs
      });
      emitter.emit("assessment_received", assessment);
      return assessment;
    },

    async getRiskScore(options) {
      const a = await api.getAssessment(options);
      return a.score;
    },

    health() {
      ensureInitialized();
      return diagnostics.health({ config: resolvedConfig, privacy, transport: transport.getStats() });
    },

    getDiagnostics() {
      ensureInitialized();
      return diagnostics.getDiagnostics({ privacy, transport: transport.getStats() });
    },

    setDiagnosticsExporter(exporter, options) {
      ensureInitialized();
      if (!exporter) {
        clearDiagnosticsExporterTimer();
        diagnosticsExporter = undefined;
        return () => {};
      }
      const normalized = normalizeDiagnosticsExportOptions(options);
      diagnosticsExporter = {
        cb: exporter,
        options: normalized,
        timer: undefined,
        windowStartMs: Date.now(),
        callsInWindow: 0
      };
      scheduleDiagnosticsExporter();
      return () => {
        if (diagnosticsExporter?.cb !== exporter) return;
        clearDiagnosticsExporterTimer();
        diagnosticsExporter = undefined;
      };
    },

    async selfTest(options) {
      ensureInitialized();
      if (!resolvedConfig?.diagnostics.debug) {
        return {
          status: "blocked",
          checks: [
            {
              name: "diagnostics.debug",
              ok: false,
              details: "Enable diagnostics.debug to run self-test."
            }
          ]
        };
      }
      await ensureReady();

      diagnostics.inc("self_test_runs", 1);

      const checks: SelfTestResult["checks"] = [];
      let blocked = false;
      let degraded = false;
      const addCheck = (name: string, ok: boolean, details?: string, severity: "blocked" | "degraded" = "degraded") => {
        checks.push({ name, ok, ...(details ? { details } : {}) });
        if (!ok) {
          if (severity === "blocked") blocked = true;
          else degraded = true;
        }
      };

      addCheck("config.app_id", !!resolvedConfig.app_id, "app_id missing", "blocked");
      addCheck("config.api_key", /^sk_[A-Za-z0-9_\\-]+$/.test(resolvedConfig.api_key), "api_key invalid", "blocked");
      addCheck("config.endpoint", isValidHttpEndpoint(resolvedConfig.endpoint), "endpoint invalid", "blocked");
      addCheck("config.schema_version", typeof SCHEMA_VERSION === "string" && SCHEMA_VERSION.length > 0, "schema_version missing", "blocked");

      const consent = privacy.getConsentSnapshot().state;
      if (resolvedConfig.privacy.consent_mode === "required") {
        addCheck("consent.granted", consent === "granted", `state=${consent}`, "blocked");
      } else {
        addCheck("consent.state", true, `state=${consent}`);
      }

      if (!capabilitySnapshot) {
        await refreshCapabilities("update");
      }
      const caps = capabilitySnapshot;
      if (!caps) {
        addCheck("capabilities", false, "capabilities unavailable", "degraded");
      } else {
        addCheck(
          "capability.fetch",
          caps.network.fetch.available,
          caps.network.fetch.available ? undefined : `reason=${caps.network.fetch.reason ?? "UNAVAILABLE_OR_BLOCKED"}`,
          "blocked"
        );
        if (resolvedConfig.identity.storage === "localstorage") {
          addCheck(
            "capability.local_storage",
            caps.storage.local_storage.available,
            caps.storage.local_storage.available ? undefined : `reason=${caps.storage.local_storage.reason ?? "UNAVAILABLE_OR_BLOCKED"}`
          );
        }
        if (resolvedConfig.transport.queue_storage === "indexeddb") {
          addCheck(
            "capability.indexed_db",
            caps.storage.indexed_db.available,
            caps.storage.indexed_db.available ? undefined : `reason=${caps.storage.indexed_db.reason ?? "UNAVAILABLE_OR_BLOCKED"}`
          );
        }
      }

      if (resolvedConfig.identity.storage === "localstorage") {
        addCheck(
          "identity.storage",
          identity.getStorageType() === "localstorage",
          identity.getStorageType() === "localstorage" ? undefined : `resolved=${identity.getStorageType()}`
        );
      }
      if (resolvedConfig.transport.queue_storage === "indexeddb") {
        addCheck(
          "transport.queue_storage",
          queueStoreType === "indexeddb",
          queueStoreType === "indexeddb" ? undefined : `resolved=${queueStoreType ?? "unknown"}`
        );
      }

      const gates = compatibilityState?.moduleGates;
      if (gates) {
        if (resolvedConfig.collectors.keyboard.enabled) {
          addCheck(
            "collector.keyboard",
            gates.keyboard.enabled,
            gates.keyboard.enabled ? undefined : `reason=${gates.keyboard.reason ?? "disabled"}`
          );
        }
        if (resolvedConfig.collectors.mouse.enabled) {
          addCheck(
            "collector.mouse",
            gates.mouse.enabled,
            gates.mouse.enabled ? undefined : `reason=${gates.mouse.reason ?? "disabled"}`
          );
        }
        if (resolvedConfig.collectors.device.enabled) {
          addCheck(
            "collector.device",
            gates.device.enabled,
            gates.device.enabled ? undefined : `reason=${gates.device.reason ?? "disabled"}`
          );
        }
        if (resolvedConfig.collectors.network.enabled) {
          addCheck(
            "collector.network",
            gates.network.enabled,
            gates.network.enabled ? undefined : `reason=${gates.network.reason ?? "disabled"}`
          );
        }
      }

      if (options?.ping) {
        if (!privacy.isCollectionAllowed()) {
          addCheck("transport.ping", false, "consent_not_granted", "blocked");
        } else if (caps && !caps.network.fetch.available) {
          addCheck("transport.ping", false, "fetch_unavailable", "blocked");
        } else {
          const pingRes = await sendSelfTestPing(options?.timeoutMs ?? 2000);
          addCheck("transport.ping", pingRes.ok, pingRes.ok ? undefined : pingRes.details, pingRes.ok ? "degraded" : "degraded");
        }
      }

      const status: SelfTestResult["status"] = blocked ? "blocked" : degraded ? "degraded" : "ok";
      if (status !== "ok") diagnostics.inc("self_test_failed", 1);
      return { status, checks };
    },

    getPersistedDiagnostics() {
      ensureInitialized();
      const cfg = persistedDiagnosticsConfig ?? resolvedConfig?.diagnostics.persistence;
      if (!cfg || !cfg.enabled) return null;
      const res = loadPersistedDiagnostics(cfg);
      if (!res.ok) {
        if (res.reason === "blocked" || res.reason === "storage_unavailable") {
          diagnostics?.inc("diagnostics_persist_blocked", 1);
        }
        return null;
      }
      return res.data;
    },

    clearPersistedDiagnostics() {
      ensureInitialized();
      const cfg = persistedDiagnosticsConfig ?? resolvedConfig?.diagnostics.persistence;
      if (!cfg) return;
      clearPersistedDiagnostics(cfg);
    },

    on(eventName, cb) {
      return emitter.on(eventName, cb);
    }
  };

  return api;
}

function buildDiagnosticsPayloadBlock(diagnostics: DiagnosticsManager, initAtMs: number): Record<string, unknown> {
  const snap = diagnostics.snapshot();
  const last = snap.lastError;
  return {
    sdk_uptime_ms: Math.max(0, Date.now() - initAtMs),
    counters: snap.counters,
    last_error: last ? { code: last.code, message: last.message, at: last.at } : undefined
  };
}

function tryParseAssessment(responseText?: string): KbioAssessment | undefined {
  if (!responseText) return undefined;
  try {
    const parsed = JSON.parse(responseText);
    if (parsed && typeof parsed === "object" && ("risk_score" in parsed || "score" in parsed)) return parsed as any;
    return undefined;
  } catch {
    return undefined;
  }
}

function finalizePayloadAndSerialize(payload: Record<string, unknown>): string {
  // Fill integrity.byte_size with a fixed point iteration (value length changes the JSON).
  for (let i = 0; i < 3; i++) {
    const s = JSON.stringify(payload);
    const n = utf8ByteLength(s);
    const integrity = (payload as any).integrity;
    if (integrity && typeof integrity === "object") {
      if (integrity.byte_size === n) return s;
      integrity.byte_size = n;
    } else {
      return s;
    }
  }
  return JSON.stringify(payload);
}

function buildFingerprintPayload(input: {
  config: ReturnType<typeof resolveConfig>;
  identity: IdentityManager;
  device: { fingerprint_id: string; signals: any; missing_signals: any };
  privacy: PrivacyManager;
  instanceId: string;
}): Record<string, unknown> {
  const identity = input.identity.getSnapshot();
  const privacy = input.privacy.getPrivacyBlock();
  return {
    app_id: input.config.app_id,
    created_at: new Date().toISOString(),
    sdk: { name: SDK_NAME, version: SDK_VERSION, instance_id: input.instanceId },
    mode: input.config.fingerprint.mode,
    identity: {
      device_id: identity.device_id,
      session_id: identity.session_id,
      session_pulse: identity.session_pulse,
      ...(identity.user ? { user: identity.user } : {})
    },
    privacy: {
      consent_state: privacy.consent_state,
      consent_source: privacy.consent_source,
      consent_updated_at: privacy.consent_updated_at,
      collection_tier: privacy.collection_tier,
      respect_privacy_signals: privacy.respect_privacy_signals,
      privacy_signals: privacy.privacy_signals
    },
    fingerprint: {
      fingerprint_id: input.device.fingerprint_id,
      signals: input.device.signals,
      missing_signals: input.device.missing_signals
    }
  };
}
