/* KBio Web Analytics SDK */

export const VERSION = "0.1.0";

export type CollectionTier = "minimal" | "standard" | "extended";
export type DeviceTelemetryCaptureMode = "raw" | "hash";
export type RawPixelMode = "grid" | "hotspots" | "none";
export type PeripheralProbeMode = "none" | "counts" | "ids";
export type PermissionMode = "off" | "manual" | "on_init";

export type IdentityConfig = {
  useCookie?: boolean;
  cookieDays?: number;
  useIndexedDb?: boolean;
};

export type IdentityUser = {
  user_id?: number | string;
  user_uuid?: string;
  user_handle?: string;
  user_id_hash?: string;
  user_handle_hash?: string;
};

export type LocationTelemetryConfig = {
  enabled?: boolean;
  permissionMode?: PermissionMode;
  endpointPath?: string;
  timeoutMs?: number;
};

export type NetworkTelemetryConfig = {
  enabled?: boolean;
  endpointPath?: string;
  includeConnectionInfo?: boolean;
  includeEndpointRtt?: boolean;
  includeResourceTiming?: boolean;
  includeWebrtc?: boolean;
  resourceTiming?: {
    sampleLimit?: number;
    sameOriginOnly?: boolean;
    includeP90?: boolean;
  };
};

export type KeyboardTelemetryConfig = {
  enabled?: boolean;
  endpointPath?: string;
  maxBufferSize?: number;
  flushIntervalMs?: number;
  captureTiming?: boolean;
  captureFieldContext?: boolean;
  captureSensors?: boolean;
  capturePaste?: boolean;
  capturePasswordFields?: boolean;
  redactRoutes?: string[];
};

export type MouseTelemetryConfig = {
  enabled?: boolean;
  endpointPath?: string;
  maxBufferSize?: number;
  flushIntervalMs?: number;
  idleThresholdMs?: number;
  maxDurationMs?: number;
  minDurationMs?: number;
  sampleHz?: number;
  minPathPx?: number;
  redactRoutes?: string[];
};

export type DecisionPollingConfig = {
  enabled?: boolean;
  endpointPath?: string;
  delayMs?: number;
  maxAttempts?: number;
  intervalMs?: number;
  includeVectors?: boolean;
  userId?: number | string | null;
  userIdProvider?: (() => number | string | null | undefined) | null;
  userIdStorageKey?: string | null;
  userUuid?: string | null;
  userUuidProvider?: (() => string | null | undefined) | null;
  userUuidStorageKey?: string | null;
};

export type CriticalAction = {
  name: string;
  selector: string;
  event?: string;
  urlPattern?: string;
  match?: "exact" | "prefix" | "regex";
};

export type UsernameSelector = {
  selector: string;
  url?: string;
  match?: "exact" | "prefix" | "regex";
  label?: string;
};

export type UsernameValueMode = "none" | "hash" | "raw";

export type PageTransmissionConfig = {
  urlPattern: string;
  match?: "exact" | "prefix" | "regex";
  overrides: Partial<TransmissionConfig>;
};

export type TransmissionConfig = {
  enabled?: boolean;
  autoSend?: boolean;
  sendIntervalMs?: number;
  minContinuousIntervalMs?: number;
  endpointPath?: string;
  criticalActions?: CriticalAction[];
  pageConfigs?: PageTransmissionConfig[];
  pauseOnHidden?: boolean;
  continuousAuthDisabledRoutes?: string[];
  minKeyboardEventsForPulse?: number;
  requireUserIdentity?: boolean;
};

export type PrivacyConfig = {
  collectionTier?: CollectionTier;
  consentGranted?: boolean;
};

export type DeviceTelemetryConfig = {
  enabled?: boolean;
  captureMode?: DeviceTelemetryCaptureMode;
  rawPixelMode?: RawPixelMode;
  peripheralProbeMode?: PeripheralProbeMode;
  permissionMode?: PermissionMode;
  permissionRequests?: {
    mediaDevices?: boolean;
    bluetooth?: boolean;
    usb?: boolean;
    hid?: boolean;
    serial?: boolean;
  };
  includeUserAgentData?: boolean;
  includeStorageEstimate?: boolean;
  includeNetworkInfo?: boolean;
  includePerformanceMemory?: boolean;
  includeDisplayPrefs?: boolean;
  includeWebglDetails?: boolean;
  maxPayloadBytes?: number;
  standardProbeTimeoutMs?: number;
  extendedProbeTimeoutMs?: number;
  totalBudgetMs?: number;
  endpointPath?: string;
};

export type KBioConfig = {
  apiBaseUrl?: string;
  apiUrl?: string;
  apiV1Prefix?: string;
  appId?: string;
  orgId?: string;
  orgCode?: string;
  orgName?: string;
  workspaceId?: string;
  workspaceCode?: string;
  workspaceName?: string;
  apiKey?: string;
  apiKeyHeader?: string;
  apiKeyPrefix?: string;
  autoProvision?: boolean;
  autoCapture?: boolean;
  capturePageViews?: boolean;
  captureClicks?: boolean;
  captureErrors?: boolean;
  capturePerformance?: boolean;
  flushIntervalMs?: number;
  maxBatchSize?: number;
  debug?: boolean;
  strictConfig?: boolean;
  emitAttemptedEvents?: boolean;
  respectDoNotTrack?: boolean;
  storageKey?: string;
  sessionStorageKey?: string;
  pulseStorageKey?: string;
  collectionDisabledRoutes?: string[];
  identity?: IdentityConfig;
  usernameSelectors?: UsernameSelector[];
  usernameValueMode?: UsernameValueMode;
  privacy?: PrivacyConfig;
  deviceTelemetry?: DeviceTelemetryConfig;
  locationTelemetry?: LocationTelemetryConfig;
  networkTelemetry?: NetworkTelemetryConfig;
  keyboardTelemetry?: KeyboardTelemetryConfig;
  mouseTelemetry?: MouseTelemetryConfig;
  transmission?: TransmissionConfig;
  decisionPolling?: DecisionPollingConfig;
};

export type KBioEvent = {
  id: string;
  type:
    | "metric"
    | "log"
    | "device"
    | "location"
    | "network"
    | "keyboard"
    | "mouse"
    | "telemetry"
    | "decision";
  name: string;
  timestamp: string;
  value?: number;
  level?: string;
  payload: Record<string, unknown>;
};

export type KBioListener = (event: KBioEvent) => void;

type MissingSignalReason =
  | "TIMEOUT"
  | "UNAVAILABLE_OR_BLOCKED"
  | "DISABLED_BY_TIER"
  | "DISABLED_BY_CONSENT"
  | "PERMISSION_REQUIRED"
  | "PERMISSION_DENIED"
  | "ERROR"
  | "BUDGET_EXCEEDED";

type MissingSignal = {
  name: string;
  reason: MissingSignalReason;
};

export type KeyClass =
  | "ALPHA"
  | "NUMBER"
  | "SYMBOL"
  | "SPACE"
  | "ENTER"
  | "BACKSPACE"
  | "DELETE"
  | "TAB"
  | "ESCAPE"
  | "ARROW"
  | "MODIFIER"
  | "FUNCTION"
  | "UNKNOWN";

export type ZoneType =
  | "ALPHA"
  | "NUMBER"
  | "SPECIAL"
  | "MODIFIER"
  | "NAV_EDIT"
  | "SYMBOL_STD"
  | "SYMBOL_MATH";

export type InputSource = "STD" | "PAD" | "VIRTUAL" | "TOUCH";

export type KeystrokeEvent = [
  number,
  ZoneType,
  KeyClass,
  number,
  number,
  number,
  number,
  InputSource,
  number
];

export type MouseGestureTuple = [
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number
];

export type LabSnapshot = {
  keyboard_events: Array<{
    dwell: number;
    flight: number;
    key_class: KeyClass;
    zone_type: ZoneType;
    ts_keydown: number;
    ts_keyup: number;
    flags: number;
  }>;
  gestures: MouseGestureTuple[];
  gesture_points: Array<{ x: number; y: number; pressure: number; ts: number }>;
  device: {
    fingerprint_id: string;
    signals: Record<string, unknown>;
    missing_signals: MissingSignal[];
  } | null;
};

type MouseGestureState = {
  originTs: number;
  startPerf: number;
  lastPerf: number;
  startX: number;
  startY: number;
  lastX: number;
  lastY: number;
  pathLength: number;
  pointCount: number;
  peakVelocity: number;
  peakAccel: number;
  prevVelocity: number;
  prevAccel: number;
  jerkEnergy: number;
  angleSum: number;
  lastAngle: number | null;
  clickType: number;
  scrollDelta: number;
  trusted: boolean;
};

type DeviceTelemetrySnapshot = {
  telemetry: {
    device: {
      fingerprint_id: string;
      signals: Record<string, unknown>;
      missing_signals: MissingSignal[];
    };
  };
};

type PixelStats = {
  mean_luma: number;
  stdev_luma: number;
  min_luma: number;
  max_luma: number;
  unique_colors: number;
  saturation_ratio: number;
};

type PixelAnomaly = {
  is_uniform: boolean;
  is_high_variance: boolean;
  note: string;
};

type PixelImperfections = {
  mean_delta: number;
  max_delta: number;
  outlier_ratio: number;
  hotspots: Array<{
    x: number;
    y: number;
    delta: number;
    rgba4: [number, number, number, number];
  }>;
};

const KEY_FLAGS = {
  REPEAT: 1 << 0,
  COMPOSED: 1 << 1,
  UNTRUSTED: 1 << 2,
  MODIFIED: 1 << 3,
  CAPS_LOCK: 1 << 4,
  NUM_LOCK: 1 << 5,
  SCROLL_LOCK: 1 << 6
} as const;

const DEFAULT_CONFIG: Required<
  Pick<
    KBioConfig,
    | "apiBaseUrl"
    | "apiV1Prefix"
    | "orgCode"
    | "orgName"
    | "workspaceCode"
    | "workspaceName"
    | "apiKey"
    | "apiKeyHeader"
    | "apiKeyPrefix"
    | "autoProvision"
    | "autoCapture"
    | "capturePageViews"
    | "captureClicks"
    | "captureErrors"
    | "capturePerformance"
    | "flushIntervalMs"
    | "maxBatchSize"
    | "debug"
    | "respectDoNotTrack"
    | "storageKey"
    | "sessionStorageKey"
    | "pulseStorageKey"
    | "collectionDisabledRoutes"
  >
> = {
  apiBaseUrl: "https://kp-bio-demo.kreesalis.com",
  apiV1Prefix: "/v1",
  orgCode: "11111111-1111-1111-1111-111111111111",
  orgName: "Demo Org",
  workspaceCode: "22222222-2222-2222-2222-222222222222",
  workspaceName: "Demo Workspace",
  apiKey: "",
  apiKeyHeader: "Authorization",
  apiKeyPrefix: "Bearer",
  autoProvision: true,
  autoCapture: true,
  capturePageViews: true,
  captureClicks: true,
  captureErrors: true,
  capturePerformance: true,
  flushIntervalMs: 5000,
  maxBatchSize: 25,
  debug: false,
  respectDoNotTrack: true,
  storageKey: "kbio_device_id",
  sessionStorageKey: "kbio_session_id",
  pulseStorageKey: "kbio_pulse_id",
  collectionDisabledRoutes: []
};

const DEFAULT_PRIVACY: Required<PrivacyConfig> = {
  collectionTier: "standard",
  consentGranted: true
};

const DEFAULT_IDENTITY: Required<IdentityConfig> = {
  useCookie: false,
  cookieDays: 730,
  useIndexedDb: true
};

const DEFAULT_DEVICE_TELEMETRY: Required<DeviceTelemetryConfig> = {
  enabled: true,
  captureMode: "raw",
  rawPixelMode: "hotspots",
  peripheralProbeMode: "counts",
  permissionMode: "manual",
  permissionRequests: {
    mediaDevices: false,
    bluetooth: false,
    usb: false,
    hid: false,
    serial: false
  },
  includeUserAgentData: true,
  includeStorageEstimate: true,
  includeNetworkInfo: true,
  includePerformanceMemory: true,
  includeDisplayPrefs: true,
  includeWebglDetails: true,
  maxPayloadBytes: 120 * 1024,
  standardProbeTimeoutMs: 15,
  extendedProbeTimeoutMs: 25,
  totalBudgetMs: 25,
  endpointPath: "/device-alpha"
};

const DEFAULT_LOCATION_TELEMETRY: Required<LocationTelemetryConfig> = {
  enabled: true,
  permissionMode: "on_init",
  endpointPath: "/location-alpha",
  timeoutMs: 8000
};

const DEFAULT_NETWORK_TELEMETRY: Required<NetworkTelemetryConfig> = {
  enabled: true,
  endpointPath: "/network-alpha",
  includeConnectionInfo: true,
  includeEndpointRtt: true,
  includeResourceTiming: true,
  includeWebrtc: true,
  resourceTiming: {
    sampleLimit: 50,
    sameOriginOnly: true,
    includeP90: false
  }
};

const DEFAULT_KEYBOARD_TELEMETRY: Required<KeyboardTelemetryConfig> = {
  enabled: true,
  endpointPath: "/keyboard-alpha",
  maxBufferSize: 200,
  flushIntervalMs: 2000,
  captureTiming: true,
  captureFieldContext: true,
  captureSensors: false,
  capturePaste: true,
  capturePasswordFields: true,
  redactRoutes: []
};

const DEFAULT_MOUSE_TELEMETRY: Required<MouseTelemetryConfig> = {
  enabled: true,
  endpointPath: "/mouse-alpha",
  maxBufferSize: 200,
  flushIntervalMs: 2000,
  idleThresholdMs: 500,
  maxDurationMs: 5000,
  minDurationMs: 0,
  sampleHz: 30,
  minPathPx: 5,
  redactRoutes: []
};

type DecisionPollingConfigResolved = {
  enabled: boolean;
  endpointPath: string;
  delayMs: number;
  maxAttempts: number;
  intervalMs: number;
  includeVectors: boolean;
  userId: number | string | null;
  userIdProvider: (() => number | string | null | undefined) | null;
  userIdStorageKey: string | null;
  userUuid: string | null;
  userUuidProvider: (() => string | null | undefined) | null;
  userUuidStorageKey: string | null;
};

const DEFAULT_DECISION_POLLING: DecisionPollingConfigResolved = {
  enabled: false,
  endpointPath: "/sdk/decision",
  delayMs: 1000,
  maxAttempts: 3,
  intervalMs: 1000,
  includeVectors: false,
  userId: null,
  userIdProvider: null,
  userIdStorageKey: null,
  userUuid: null,
  userUuidProvider: null,
  userUuidStorageKey: null
};

const DEFAULT_TRANSMISSION: Required<TransmissionConfig> = {
  enabled: false,
  autoSend: true,
  sendIntervalMs: 10000,
  minContinuousIntervalMs: 30000,
  endpointPath: "/telemetry-batches",
  criticalActions: [],
  pageConfigs: [],
  pauseOnHidden: true,
  continuousAuthDisabledRoutes: [],
  minKeyboardEventsForPulse: 20,
  requireUserIdentity: true
};

type KBioQueueItem =
  | {
      type: "metric";
      payload: Record<string, unknown>;
    }
  | {
      type: "log";
      payload: Record<string, unknown>;
    };

let singleton: KBioClient | null = null;

export function initialize(config: KBioConfig = {}): KBioClient {
  if (singleton) return singleton;
  singleton = new KBioClient(config);
  return singleton;
}

export function getClient(): KBioClient | null {
  return singleton;
}

export function destroy(): void {
  if (!singleton) return;
  singleton.destroy();
  singleton = null;
}

export class KBioClient {
  public readonly config: KBioConfig;
  public readonly ready: Promise<void>;

  private readonly apiUrl: string;
  private readonly privacy: Required<PrivacyConfig>;
  private readonly usernameSelectors: UsernameSelector[];
  private readonly usernameValueMode: UsernameValueMode;
  private readonly deviceTelemetry: Required<DeviceTelemetryConfig>;
  private readonly locationTelemetry: Required<LocationTelemetryConfig>;
  private readonly networkTelemetry: Required<NetworkTelemetryConfig>;
  private readonly keyboardTelemetry: Required<KeyboardTelemetryConfig>;
  private readonly mouseTelemetry: Required<MouseTelemetryConfig>;
  private readonly transmissionConfig: Required<TransmissionConfig>;
  private readonly decisionPolling: DecisionPollingConfigResolved;
  private readonly listeners = new Set<KBioListener>();
  private readonly queue: KBioQueueItem[] = [];
  private readonly cleanupHandlers: Array<() => void> = [];
  private sessionId: string;
  private deviceId: string;
  private pulseId: number;
  private orgId?: string;
  private workspaceId?: string;
  private flushing = false;
  private disabled = false;
  private flushTimer: number | null = null;
  private deviceAlphaSent = false;
  private locationAlphaSent = false;
  private networkAlphaSent = false;
  private lastEndpointRttMs: number | null = null;
  private keyboardBuffer: KeystrokeEvent[] = [];
  private keyboardPending = new Map<string, number[]>();
  private keyboardBatchId = createId("kb_k");
  private keyboardSuppression = {
    total: 0,
    consent: 0,
    redacted: 0,
    password: 0,
    route: 0
  };
  private keyboardTiming: Array<[number, number, number, number]> = [];
  private keyboardPasteDetected = false;
  private keyboardCurrentField: {
    element: HTMLElement;
    field_id_hash: string;
    field_kind: string;
    autocomplete_present: boolean;
    masked_input: boolean;
    focus_ts_ms: number;
    blur_ts_ms: number | null;
    keystroke_count: number;
    backspace_count: number;
    paste_detected: boolean;
  } | null = null;
  private keyboardFieldContexts: Array<Record<string, unknown>> = [];
  private keyboardOriginTs: number | null = null;
  private keyboardDropped = 0;
  private mouseBuffer: MouseGestureTuple[] = [];
  private gesturePointBuffer: Array<{ x: number; y: number; pressure: number; ts: number }> = [];
  private mouseBatchId = createId("kb_m");
  private mouseCurrentGesture: MouseGestureState | null = null;
  private mouseIdleTimer: number | null = null;
  private mouseLastSamplePerf = 0;
  private mouseSuppression = {
    total: 0,
    consent: 0,
    redacted: 0,
    route: 0
  };
  private mouseDropped = 0;
  private transmissionTimer: number | null = null;
  private transmissionPaused = false;
  private transmissionInFlight = false;
  private transmissionPending: { mode: "continuous" | "single_event"; action?: string } | null = null;
  private lastTransmissionMs: number | null = null;
  private lastContinuousTransmissionMs: number | null = null;
  private lastUsernameValue: string | null = null;
  private collectionStartMs: number = Date.now();
  private activeTransmissionConfig: Required<TransmissionConfig> | null = null;
  private criticalActionHandlers = new Map<string, EventListener>();
  private currentPath = "";
  private sdkInstanceId = createId("sdk");
  private historyPatched = false;
  private collectionSuppressed = false;
  private lastDeviceTelemetry: {
    fingerprint_id: string;
    signals: Record<string, unknown>;
    missing_signals: MissingSignal[];
  } | null = null;
  private keyboardSensors: {
    orientation?: Record<string, unknown>;
    motion?: Record<string, unknown>;
    light?: Record<string, unknown>;
    screen?: Record<string, unknown>;
  } = {};
  private identityConfig: Required<IdentityConfig>;
  private identityUser: IdentityUser | null = null;
  private deviceIdReady: Promise<void>;
  private deviceIdSource: "local_storage" | "indexed_db" | "cookie" | "memory" = "memory";
  private storageReasons: {
    local_storage?: string;
    indexed_db?: string;
    cookies?: string;
  } = {};
  private diagnostics = {
    device: {
      probesAttempted: 0,
      probesSucceeded: 0,
      probesTimedOut: 0,
      missingSignals: {} as Record<string, number>,
      byteSizeEstimate: 0
    },
    identity: {
      device_id_source: "memory",
      storage_failures: 0,
      identify_calls: 0,
      clear_identity_calls: 0,
      last_error: undefined as string | undefined
    }
  };
  private decisionOutputs = new Map<string, Record<string, unknown>>();
  private decisionAttempts = new Map<string, number>();
  private decisionUserIdWaits = new Map<string, number>();

  constructor(config: KBioConfig = {}) {
    if (config.strictConfig) {
      const missing: string[] = [];
      if (!config.apiUrl && !config.apiBaseUrl) {
        missing.push("apiBaseUrl/apiUrl");
      }
      const hasOrg = Boolean(config.orgId) || Boolean(config.orgCode);
      const hasWorkspace = Boolean(config.workspaceId) || Boolean(config.workspaceCode);
      if (!hasOrg) missing.push("orgId/orgCode");
      if (!hasWorkspace) missing.push("workspaceId/workspaceCode");
      if (missing.length) {
        throw new Error(
          `KBio SDK strictConfig missing required config: ${missing.join(", ")}`
        );
      }
    }
    this.config = { ...DEFAULT_CONFIG, ...config };
    if (!this.config.orgId && typeof this.config.orgCode === "string" && isUuid(this.config.orgCode)) {
      this.config.orgId = this.config.orgCode;
    }
    if (
      !this.config.workspaceId &&
      typeof this.config.workspaceCode === "string" &&
      isUuid(this.config.workspaceCode)
    ) {
      this.config.workspaceId = this.config.workspaceCode;
    }
    this.identityConfig = { ...DEFAULT_IDENTITY, ...(config.identity || {}) };
    this.privacy = { ...DEFAULT_PRIVACY, ...(config.privacy || {}) };
    this.usernameSelectors = (config.usernameSelectors || []).filter((entry) => entry?.selector);
    this.usernameValueMode = config.usernameValueMode || "none";
    this.deviceTelemetry = {
      ...DEFAULT_DEVICE_TELEMETRY,
      ...(config.deviceTelemetry || {})
    };
    this.locationTelemetry = {
      ...DEFAULT_LOCATION_TELEMETRY,
      ...(config.locationTelemetry || {})
    };
    this.networkTelemetry = {
      ...DEFAULT_NETWORK_TELEMETRY,
      ...(config.networkTelemetry || {}),
      resourceTiming: {
        ...DEFAULT_NETWORK_TELEMETRY.resourceTiming,
        ...(config.networkTelemetry?.resourceTiming || {})
      }
    };
    this.keyboardTelemetry = {
      ...DEFAULT_KEYBOARD_TELEMETRY,
      ...(config.keyboardTelemetry || {})
    };
    this.mouseTelemetry = {
      ...DEFAULT_MOUSE_TELEMETRY,
      ...(config.mouseTelemetry || {})
    };
    this.transmissionConfig = {
      ...DEFAULT_TRANSMISSION,
      ...(config.transmission || {})
    };
    this.decisionPolling = {
      ...DEFAULT_DECISION_POLLING,
      ...(config.decisionPolling || {})
    };
    this.apiUrl =
      this.config.apiUrl ||
      joinUrl(this.config.apiBaseUrl || DEFAULT_CONFIG.apiBaseUrl, this.config.apiV1Prefix || DEFAULT_CONFIG.apiV1Prefix);

    this.deviceId = createId("dev");
    this.sessionId = getOrCreateSessionId(this.config.sessionStorageKey || DEFAULT_CONFIG.sessionStorageKey);
    this.pulseId = getOrCreatePulseId(this.config.pulseStorageKey || DEFAULT_CONFIG.pulseStorageKey);
    this.deviceIdReady = this.resolveDeviceId();
    this.ready = this.bootstrap();
  }

  public on(listener: KBioListener): () => void {
    this.listeners.add(listener);
    return () => this.off(listener);
  }

  public off(listener: KBioListener): void {
    this.listeners.delete(listener);
  }

  public getDiagnostics(): Record<string, unknown> {
    return this.diagnostics;
  }

  public getBufferStats(): { keyboard: number; mouse: number; sensors: number; queued: number } {
    const sensorCount = Object.values(this.keyboardSensors || {}).filter(
      (entry) => entry && Object.keys(entry).length > 0
    ).length;
    return {
      keyboard: this.keyboardBuffer.length,
      mouse: this.mouseBuffer.length,
      sensors: sensorCount,
      queued: this.queue.length
    };
  }

  public identify(payload: IdentityUser): void {
    this.identityUser = {
      user_id: payload.user_id ?? undefined,
      user_uuid: payload.user_uuid ?? undefined,
      user_handle: payload.user_handle ?? undefined,
      user_id_hash: payload.user_id_hash ?? undefined,
      user_handle_hash: payload.user_handle_hash ?? undefined
    };
    this.diagnostics.identity.identify_calls += 1;
  }

  public clearIdentity(): void {
    this.identityUser = null;
    this.diagnostics.identity.clear_identity_calls += 1;
  }

  public getIdentity(): Record<string, unknown> {
    const identity: Record<string, unknown> = {
      device_id: this.deviceId,
      session_id: this.sessionId,
      session_pulse: this.pulseId
    };
    if (
      this.identityUser?.user_id !== undefined ||
      this.identityUser?.user_uuid ||
      this.identityUser?.user_handle ||
      this.identityUser?.user_id_hash ||
      this.identityUser?.user_handle_hash
    ) {
      identity.user = { ...this.identityUser };
    }
    const username = this.resolveUsernameValue();
    if (username) {
      identity.username = username;
    }
    return identity;
  }

  public getLabSnapshot(): LabSnapshot {
    const keyboard_events = this.keyboardBuffer.map((tuple, index) => {
      const ts_keydown = tuple[4];
      const ts_keyup = tuple[5] || 0;
      const dwell = ts_keyup > 0 ? ts_keyup - ts_keydown : 0;
      let flight = 0;
      if (index > 0) {
        const prev = this.keyboardBuffer[index - 1];
        const prevKeyup = prev[5];
        if (prevKeyup > 0) {
          flight = ts_keydown - prevKeyup;
        }
      }
      return {
        dwell: round2(dwell),
        flight: round2(flight),
        key_class: tuple[2],
        zone_type: tuple[1],
        ts_keydown,
        ts_keyup,
        flags: tuple[8]
      };
    });

    return {
      keyboard_events,
      gestures: [...this.mouseBuffer],
      gesture_points: [...this.gesturePointBuffer],
      device: this.lastDeviceTelemetry ? { ...this.lastDeviceTelemetry } : null
    };
  }

  public reset(): void {
    this.sessionId = createId("sess");
    this.pulseId = 0;
    this.lastUsernameValue = null;
    this.decisionOutputs.clear();
    this.decisionAttempts.clear();
    try {
      window.sessionStorage.setItem(
        this.config.sessionStorageKey || DEFAULT_CONFIG.sessionStorageKey,
        this.sessionId
      );
      window.sessionStorage.setItem(
        this.config.pulseStorageKey || DEFAULT_CONFIG.pulseStorageKey,
        String(this.pulseId)
      );
    } catch (error) {
      // Ignore storage failures.
    }
    this.queue.length = 0;
    this.resetBehavioralBuffers();
  }

  public async requestPeripheralAccess(): Promise<void> {
    if (!isBrowser()) return;
    const requested = this.deviceTelemetry.permissionRequests || DEFAULT_DEVICE_TELEMETRY.permissionRequests;

    if (requested.mediaDevices && navigator.mediaDevices?.getUserMedia) {
      try {
        await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
      } catch (error) {
        this.recordMissingSignal("media_devices_permission", "PERMISSION_DENIED");
      }
    }

    if (requested.bluetooth && "bluetooth" in navigator) {
      try {
        const bluetooth = (navigator as Navigator & { bluetooth?: { requestDevice?: Function } }).bluetooth;
        if (bluetooth?.requestDevice) {
          await bluetooth.requestDevice({ acceptAllDevices: true });
        }
      } catch (error) {
        this.recordMissingSignal("bluetooth_permission", "PERMISSION_DENIED");
      }
    }

    if (requested.usb && "usb" in navigator) {
      try {
        const usb = (navigator as Navigator & { usb?: { requestDevice?: Function } }).usb;
        if (usb?.requestDevice) {
          await usb.requestDevice({ filters: [] });
        }
      } catch (error) {
        this.recordMissingSignal("usb_permission", "PERMISSION_DENIED");
      }
    }

    if (requested.hid && "hid" in navigator) {
      try {
        const hid = (navigator as Navigator & { hid?: { requestDevice?: Function } }).hid;
        if (hid?.requestDevice) {
          await hid.requestDevice({ filters: [] });
        }
      } catch (error) {
        this.recordMissingSignal("hid_permission", "PERMISSION_DENIED");
      }
    }

    if (requested.serial && "serial" in navigator) {
      try {
        const serial = (navigator as Navigator & { serial?: { requestPort?: Function } }).serial;
        if (serial?.requestPort) {
          await serial.requestPort({ filters: [] });
        }
      } catch (error) {
        this.recordMissingSignal("serial_permission", "PERMISSION_DENIED");
      }
    }

    await this.captureDeviceAlpha(true);
  }

  public async requestLocationAccess(): Promise<void> {
    if (!isBrowser()) return;
    await this.captureLocationAlpha(true, true);
  }

  private async ensureIdentityReady(): Promise<void> {
    await this.deviceIdReady;
  }

  private async resolveDeviceId(): Promise<void> {
    if (!isBrowser()) {
      this.deviceId = createId("dev");
      this.deviceIdSource = "memory";
      this.diagnostics.identity.device_id_source = this.deviceIdSource;
      return;
    }

    const storageKey = this.config.storageKey || DEFAULT_CONFIG.storageKey;

    const localId = this.safeReadLocalStorage(storageKey);
    if (localId) {
      this.deviceId = localId;
      this.deviceIdSource = "local_storage";
      await this.persistDeviceId(localId);
      this.diagnostics.identity.device_id_source = this.deviceIdSource;
      return;
    }

    const cookieId = this.identityConfig.useCookie ? this.safeReadCookie(storageKey) : null;
    if (cookieId) {
      this.deviceId = cookieId;
      this.deviceIdSource = "cookie";
      await this.persistDeviceId(cookieId);
      this.diagnostics.identity.device_id_source = this.deviceIdSource;
      return;
    }

    if (this.identityConfig.useIndexedDb) {
      const idbId = await this.safeReadIndexedDb(storageKey);
      if (idbId) {
        this.deviceId = idbId;
        this.deviceIdSource = "indexed_db";
        await this.persistDeviceId(idbId);
        this.diagnostics.identity.device_id_source = this.deviceIdSource;
        return;
      }
    }

    const newId = createId("dev");
    this.deviceId = newId;
    if (this.safeWriteLocalStorage(storageKey, newId)) {
      this.deviceIdSource = "local_storage";
    } else if (this.identityConfig.useIndexedDb && (await this.safeWriteIndexedDb(storageKey, newId))) {
      this.deviceIdSource = "indexed_db";
    } else if (this.identityConfig.useCookie && this.safeWriteCookie(storageKey, newId)) {
      this.deviceIdSource = "cookie";
    } else {
      this.deviceIdSource = "memory";
    }
    this.diagnostics.identity.device_id_source = this.deviceIdSource;
  }

  private async persistDeviceId(deviceId: string): Promise<void> {
    const storageKey = this.config.storageKey || DEFAULT_CONFIG.storageKey;
    this.safeWriteLocalStorage(storageKey, deviceId);
    if (this.identityConfig.useIndexedDb) {
      await this.safeWriteIndexedDb(storageKey, deviceId);
    }
    if (this.identityConfig.useCookie) {
      this.safeWriteCookie(storageKey, deviceId);
    }
  }

  private safeReadLocalStorage(key: string): string | null {
    try {
      const value = window.localStorage.getItem(key);
      return value;
    } catch (error) {
      this.storageReasons.local_storage = "blocked";
      this.diagnostics.identity.storage_failures += 1;
      return null;
    }
  }

  private safeWriteLocalStorage(key: string, value: string): boolean {
    try {
      window.localStorage.setItem(key, value);
      return true;
    } catch (error) {
      this.storageReasons.local_storage = "blocked";
      this.diagnostics.identity.storage_failures += 1;
      return false;
    }
  }

  private safeReadCookie(key: string): string | null {
    if (!navigator.cookieEnabled) {
      this.storageReasons.cookies = "unavailable";
      return null;
    }
    return readCookie(key);
  }

  private safeWriteCookie(key: string, value: string): boolean {
    if (!navigator.cookieEnabled) {
      this.storageReasons.cookies = "unavailable";
      return false;
    }
    try {
      writeCookie(key, value, this.identityConfig.cookieDays);
      return true;
    } catch (error) {
      this.storageReasons.cookies = "blocked";
      this.diagnostics.identity.storage_failures += 1;
      return false;
    }
  }

  private async safeReadIndexedDb(key: string): Promise<string | null> {
    if (typeof indexedDB === "undefined") {
      this.storageReasons.indexed_db = "unavailable";
      return null;
    }
    try {
      return await readIndexedDbValue("kbio_sdk", "identity", key);
    } catch (error) {
      this.storageReasons.indexed_db = "threw";
      this.diagnostics.identity.storage_failures += 1;
      return null;
    }
  }

  private async safeWriteIndexedDb(key: string, value: string): Promise<boolean> {
    if (typeof indexedDB === "undefined") {
      this.storageReasons.indexed_db = "unavailable";
      return false;
    }
    try {
      await writeIndexedDbValue("kbio_sdk", "identity", key, value);
      return true;
    } catch (error) {
      this.storageReasons.indexed_db = "threw";
      this.diagnostics.identity.storage_failures += 1;
      return false;
    }
  }

  public async track(
    name: string,
    tags: Record<string, unknown> = {},
    value: number = 1
  ): Promise<void> {
    if (this.disabled) return;
    this.collectionSuppressed = this.isCollectionSuppressed(location.pathname || "/");
    if (this.collectionSuppressed) return;
    await this.ensureIdentityReady();
    if (!this.transmissionConfig.enabled) {
      this.incrementPulse();
    }
    const payload = {
      name,
      value,
      tags: {
        ...this.baseTags(),
        ...tags
      },
      org_id: this.orgId ?? this.config.orgId,
      workspace_id: this.workspaceId ?? this.config.workspaceId
    };
    this.enqueue({ type: "metric", payload });
    this.emit({
      id: createId("evt"),
      type: "metric",
      name,
      value,
      timestamp: new Date().toISOString(),
      payload
    });
  }

  public async log(
    level: "debug" | "info" | "warn" | "error",
    message: string,
    context: Record<string, unknown> = {}
  ): Promise<void> {
    if (this.disabled) return;
    this.collectionSuppressed = this.isCollectionSuppressed(location.pathname || "/");
    if (this.collectionSuppressed) return;
    await this.ensureIdentityReady();
    if (!this.transmissionConfig.enabled) {
      this.incrementPulse();
    }
    const payload = {
      level,
      message,
      context: {
        ...this.baseTags(),
        ...context
      },
      org_id: this.orgId ?? this.config.orgId,
      workspace_id: this.workspaceId ?? this.config.workspaceId
    };
    this.enqueue({ type: "log", payload });
    this.emit({
      id: createId("log"),
      type: "log",
      name: message,
      level,
      timestamp: new Date().toISOString(),
      payload
    });
  }

  public async flush(options: { keepalive?: boolean } = {}): Promise<void> {
    if (this.disabled || this.flushing) return;
    await this.ensureIdentityReady();
    if (!this.orgId && !this.config.orgId) return;
    if (!this.workspaceId && !this.config.workspaceId) return;
    const transmissionEnabled = this.transmissionConfig.enabled;
    const hasKeyboard = !transmissionEnabled && this.keyboardBuffer.length > 0;
    const hasMouse = !transmissionEnabled && this.mouseBuffer.length > 0;
    if (this.queue.length === 0 && !hasKeyboard && !hasMouse) return;

    this.flushing = true;
    try {
      if (hasKeyboard) {
        await this.flushKeyboardBuffer(options.keepalive);
      }
      if (hasMouse) {
        await this.flushMouseBuffer(options.keepalive);
      }
      while (this.queue.length > 0) {
        const item = this.queue.shift();
        if (!item) break;

        const ok = await this.safeExecute(async () => {
          if (item.type === "metric") {
            await this.postJson("/metrics-events", item.payload, options.keepalive);
          } else {
            await this.postJson("/log-entries", item.payload, options.keepalive);
          }
          return true;
        });

        if (!ok) {
          this.queue.unshift(item);
          break;
        }
      }
    } finally {
      this.flushing = false;
    }
  }

  public destroy(): void {
    this.cleanupHandlers.forEach((cleanup) => cleanup());
    this.cleanupHandlers.length = 0;
    if (this.flushTimer !== null) {
      window.clearInterval(this.flushTimer);
      this.flushTimer = null;
    }
    if (this.mouseIdleTimer !== null) {
      window.clearTimeout(this.mouseIdleTimer);
      this.mouseIdleTimer = null;
    }
    if (this.transmissionTimer !== null) {
      window.clearInterval(this.transmissionTimer);
      this.transmissionTimer = null;
    }
    this.listeners.clear();
    this.queue.length = 0;
    this.keyboardBuffer = [];
    this.keyboardPending.clear();
    this.keyboardTiming = [];
    this.keyboardFieldContexts = [];
    this.mouseBuffer = [];
  }

  private async bootstrap(): Promise<void> {
    if (!isBrowser()) {
      this.disabled = true;
      return;
    }

    if (this.config.respectDoNotTrack && navigator.doNotTrack === "1") {
      this.disabled = true;
      return;
    }

    await this.ensureIdentityReady();
    this.collectionSuppressed = this.isCollectionSuppressed(location.pathname || "/");
    await this.ensureOrgWorkspace();
    void this.captureDeviceAlpha();
    if (this.locationTelemetry.permissionMode !== "on_init") {
      void this.captureLocationAlpha();
    }
    if (!this.transmissionConfig.enabled) {
      void this.captureNetworkAlpha();
    }
    if (this.deviceTelemetry.permissionMode === "on_init") {
      void this.requestPeripheralAccess();
    }
    if (this.locationTelemetry.permissionMode === "on_init") {
      void this.requestLocationAccess();
    }
    if (this.keyboardTelemetry.enabled) {
      this.setupKeyboardCollector();
    }
    if (this.mouseTelemetry.enabled) {
      this.setupMouseCollector();
    }
    if (this.transmissionConfig.enabled) {
      this.setupTransmissionManager();
    }
    this.startFlushTimer();
    this.registerLifecycleFlush();

    if (this.config.autoCapture) {
      this.setupAutoCapture();
    }

    await this.track("sdk_initialized", { sdk_version: VERSION });
  }

  private async ensureOrgWorkspace(): Promise<void> {
    if (this.config.orgId) this.orgId = this.config.orgId;
    if (this.config.workspaceId) this.workspaceId = this.config.workspaceId;
    if (this.orgId && this.workspaceId) return;

    const orgId = this.orgId || (await this.resolveOrgId());
    if (orgId) this.orgId = orgId;

    const workspaceId = this.workspaceId || (await this.resolveWorkspaceId(orgId));
    if (workspaceId) this.workspaceId = workspaceId;
  }

  private async resolveOrgId(): Promise<string | undefined> {
    if (!this.config.orgCode) return undefined;

    const existing = await this.safeExecute(async () => {
      const data = await this.getJson<Array<{ org_uuid: string; org_code: string }>>(
        "/orgs?skip=0&limit=100"
      );
      return data.find((org) => org.org_code === this.config.orgCode);
    });

    if (existing?.org_uuid) return existing.org_uuid;
    if (!this.config.autoProvision) return undefined;

    const created = await this.safeExecute(async () => {
      return this.postJson<{ org_uuid: string }>("/orgs", {
        org_uuid: createUuid(),
        org_code: this.config.orgCode,
        org_name: this.config.orgName || this.config.orgCode
      });
    });

    return created?.org_uuid;
  }

  private async resolveWorkspaceId(orgId?: string): Promise<string | undefined> {
    const workspaceCode = this.config.workspaceCode;
    if (!orgId || !workspaceCode) return undefined;

    const existing = await this.safeExecute(async () => {
      const data = await this.getJson<
        Array<{ org_id: string; workspace_uuid: string; workspace_name: string }>
      >("/workspaces?skip=0&limit=100");
      return data.find(
        (ws) =>
          ws.org_id === orgId &&
          (ws.workspace_uuid === workspaceCode || ws.workspace_name === workspaceCode)
      );
    });

    if (existing?.workspace_uuid) return existing.workspace_uuid;
    if (!this.config.autoProvision) return undefined;

    const created = await this.safeExecute(async () => {
      const workspaceUuid = isUuid(workspaceCode)
        ? workspaceCode
        : createUuid();
      return this.postJson<{ workspace_uuid: string }>("/workspaces", {
        workspace_uuid: workspaceUuid,
        workspace_name: this.config.workspaceName || workspaceCode,
        org_id: orgId
      });
    });

    return created?.workspace_uuid;
  }

  private async captureDeviceAlpha(force = false): Promise<void> {
    if (this.deviceAlphaSent && !force) return;
    if (!this.deviceTelemetry.enabled) return;
    this.collectionSuppressed = this.isCollectionSuppressed(location.pathname || "/");
    if (this.collectionSuppressed) return;
    await this.ensureIdentityReady();
    if (!this.privacy.consentGranted) {
      this.recordMissingSignal("telemetry.device", "DISABLED_BY_CONSENT");
      return;
    }

    const orgId = this.orgId ?? this.config.orgId;
    const workspaceId = this.workspaceId ?? this.config.workspaceId;
    if (!orgId || !workspaceId) return;

    const telemetry = await this.collectDeviceTelemetry();
    if (!telemetry) return;

    this.lastDeviceTelemetry = telemetry.payload.telemetry.device;

    const payload = {
      device_client_id: this.deviceId,
      fingerprint_id: telemetry.fingerprintId,
      device_alpha_payload: telemetry.payload,
      org_id: orgId,
      workspace_id: workspaceId
    };

    const ok = await this.safeExecute(async () => {
      await this.postJson(this.deviceTelemetry.endpointPath || DEFAULT_DEVICE_TELEMETRY.endpointPath, payload);
      return true;
    });

    const shouldEmit = ok || this.config.emitAttemptedEvents;
    if (ok) {
      this.deviceAlphaSent = true;
    }
    if (shouldEmit) {
      this.emit({
        id: createId("device"),
        type: "device",
        name: ok ? "device_alpha_sent" : "device_alpha_built",
        timestamp: new Date().toISOString(),
        payload
      });
    }
  }

  private async captureLocationAlpha(force = false, prompt = false): Promise<void> {
    if (this.locationAlphaSent && !force) return;
    if (!this.locationTelemetry.enabled) return;
    this.collectionSuppressed = this.isCollectionSuppressed(location.pathname || "/");
    if (this.collectionSuppressed) return;
    await this.ensureIdentityReady();
    if (!this.privacy.consentGranted) return;

    const orgId = this.orgId ?? this.config.orgId;
    const workspaceId = this.workspaceId ?? this.config.workspaceId;
    if (!orgId || !workspaceId) return;

    const telemetry = await this.collectLocationTelemetry(prompt);
    if (!telemetry) return;

    const locationId = (
      telemetry.telemetry as { location?: { location_id?: string } }
    )?.location?.location_id;

    const payload = {
      device_client_id: this.deviceId,
      location_client_id: locationId || createId("loc"),
      location_alpha_payload: telemetry,
      org_id: orgId,
      workspace_id: workspaceId
    };

    const ok = await this.safeExecute(async () => {
      await this.postJson(
        this.locationTelemetry.endpointPath || DEFAULT_LOCATION_TELEMETRY.endpointPath,
        payload
      );
      return true;
    });

    const shouldEmit = ok || this.config.emitAttemptedEvents;
    if (ok) {
      this.locationAlphaSent = true;
    }
    if (shouldEmit) {
      this.emit({
        id: createId("location"),
        type: "location",
        name: ok ? "location_alpha_sent" : "location_alpha_built",
        timestamp: new Date().toISOString(),
        payload
      });
    }
  }

  private async captureNetworkAlpha(force = false): Promise<void> {
    if (this.networkAlphaSent && !force) return;
    if (!this.networkTelemetry.enabled) return;
    this.collectionSuppressed = this.isCollectionSuppressed(location.pathname || "/");
    if (this.collectionSuppressed) return;
    await this.ensureIdentityReady();
    if (!this.privacy.consentGranted) return;

    const orgId = this.orgId ?? this.config.orgId;
    const workspaceId = this.workspaceId ?? this.config.workspaceId;
    if (!orgId || !workspaceId) return;

    const telemetry = this.collectNetworkTelemetry();
    if (!telemetry) return;

    const payload = {
      device_client_id: this.deviceId,
      fingerprint_id: telemetry.fingerprintId,
      network_alpha_payload: telemetry.payload,
      org_id: orgId,
      workspace_id: workspaceId
    };

    const ok = await this.safeExecute(async () => {
      await this.postJson(
        this.networkTelemetry.endpointPath || DEFAULT_NETWORK_TELEMETRY.endpointPath,
        payload
      );
      return true;
    });

    const shouldEmit = ok || this.config.emitAttemptedEvents;
    if (ok) {
      this.networkAlphaSent = true;
    }
    if (shouldEmit) {
      this.emit({
        id: createId("network"),
        type: "network",
        name: ok ? "network_alpha_sent" : "network_alpha_built",
        timestamp: new Date().toISOString(),
        payload
      });
    }
  }

  private collectNetworkTelemetry(): {
    fingerprintId: string;
    payload: Record<string, unknown>;
  } | null {
    if (!isBrowser()) return null;

    const missingSignals: MissingSignal[] = [];
    const signals: Record<string, unknown> = {};
    const fingerprintId = createId("fp_net");

    if (this.networkTelemetry.includeConnectionInfo) {
      const navAny = navigator as Navigator & {
        connection?: {
          type?: string;
          effectiveType?: string;
          rtt?: number;
          downlink?: number;
          downlinkMax?: number;
          saveData?: boolean;
        };
        mozConnection?: {
          type?: string;
          effectiveType?: string;
          rtt?: number;
          downlink?: number;
          downlinkMax?: number;
          saveData?: boolean;
        };
        webkitConnection?: {
          type?: string;
          effectiveType?: string;
          rtt?: number;
          downlink?: number;
          downlinkMax?: number;
          saveData?: boolean;
        };
      };
      const connection = navAny.connection || navAny.mozConnection || navAny.webkitConnection;
      const uaMobile =
        (navigator as Navigator & { userAgentData?: { mobile?: boolean } }).userAgentData?.mobile ??
        /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

      if (connection) {
        const rtt = sanitizeNumber(connection.rtt);
        const downlink = sanitizeNumber(connection.downlink);
        const downlinkMax = sanitizeNumber(connection.downlinkMax);
        const connectionType = safeText(connection.type ?? null);
        signals.connection = {
          type: connectionType,
          effective_type: safeText(connection.effectiveType ?? null),
          rtt_ms: rtt,
          downlink_mbps: downlink,
          downlink_max_mbps: downlinkMax,
          is_cellular: connectionType === "cellular",
          is_mobile: Boolean(uaMobile),
          save_data: Boolean(connection.saveData)
        };
      } else {
        missingSignals.push({ name: "connection_api", reason: "UNAVAILABLE_OR_BLOCKED" });
      }
    }

    signals.online = navigator.onLine;
    signals.wifi = { ssid: null, status: "unavailable_in_browser" };
    signals.vpn = { status: "unavailable_in_browser" };
    signals.proxy = { status: "unavailable_in_browser" };

    if (this.networkTelemetry.includeEndpointRtt) {
      if (this.lastEndpointRttMs !== null) {
        signals.endpoint_rtt_ms = Math.max(0, Math.round(this.lastEndpointRttMs));
      } else {
        missingSignals.push({ name: "endpoint_rtt", reason: "UNAVAILABLE_OR_BLOCKED" });
      }
    }

    if (this.networkTelemetry.includeResourceTiming) {
      const summary = this.collectResourceTimingSummary();
      if (summary) {
        signals.resource_timing_summary = summary;
      } else {
        missingSignals.push({ name: "resource_timing", reason: "UNAVAILABLE_OR_BLOCKED" });
      }
    }

    if (this.networkTelemetry.includeWebrtc) {
      signals.webrtc = {
        available: typeof RTCPeerConnection !== "undefined"
      };
    }

    return {
      fingerprintId,
      payload: {
        telemetry: {
          network: {
            fingerprint_id: fingerprintId,
            signals,
            missing_signals: missingSignals
          }
        }
      }
    };
  }

  private collectResourceTimingSummary(): Record<string, number> | null {
    if (!("performance" in window) || !performance.getEntriesByType) return null;

    const options = this.networkTelemetry.resourceTiming || DEFAULT_NETWORK_TELEMETRY.resourceTiming;
    const sampleLimit = Math.max(
      1,
      options.sampleLimit ?? DEFAULT_NETWORK_TELEMETRY.resourceTiming.sampleLimit ?? 50
    );
    const sameOriginOnly =
      options.sameOriginOnly ?? DEFAULT_NETWORK_TELEMETRY.resourceTiming.sameOriginOnly;

    const entries = performance.getEntriesByType("resource") as PerformanceResourceTiming[];
    if (!entries?.length) return { count: 0 };

    const filtered: PerformanceResourceTiming[] = [];
    for (let i = entries.length - 1; i >= 0 && filtered.length < sampleLimit; i -= 1) {
      const entry = entries[i];
      if (!entry || !entry.name) continue;
      if (sameOriginOnly) {
        try {
          const url = new URL(entry.name, location.href);
          if (url.origin !== location.origin) continue;
        } catch (error) {
          continue;
        }
      }
      filtered.push(entry);
    }

    if (!filtered.length) return { count: 0 };

    const dns: number[] = [];
    const connect: number[] = [];
    const ttfb: number[] = [];
    const response: number[] = [];

    filtered.forEach((entry) => {
      const dnsTime = entry.domainLookupEnd - entry.domainLookupStart;
      const connectTime = entry.connectEnd - entry.connectStart;
      const ttfbTime = entry.responseStart - entry.requestStart;
      const responseTime = entry.responseEnd - entry.responseStart;

      if (dnsTime >= 0) dns.push(dnsTime);
      if (connectTime >= 0) connect.push(connectTime);
      if (ttfbTime >= 0) ttfb.push(ttfbTime);
      if (responseTime >= 0) response.push(responseTime);
    });

    const includeP90 = options.includeP90 ?? DEFAULT_NETWORK_TELEMETRY.resourceTiming.includeP90;
    const summary: Record<string, number> = {
      count: filtered.length,
      dns_ms_p50: percentile(dns, 0.5),
      connect_ms_p50: percentile(connect, 0.5),
      ttfb_ms_p50: percentile(ttfb, 0.5),
      response_ms_p50: percentile(response, 0.5)
    };

    if (includeP90) {
      summary.dns_ms_p90 = percentile(dns, 0.9);
      summary.connect_ms_p90 = percentile(connect, 0.9);
      summary.ttfb_ms_p90 = percentile(ttfb, 0.9);
      summary.response_ms_p90 = percentile(response, 0.9);
    }

    return summary;
  }

  private setupKeyboardCollector(): void {
    const onKeyDown = (event: KeyboardEvent) => this.handleKeyDown(event);
    const onKeyUp = (event: KeyboardEvent) => this.handleKeyUp(event);
    const onPaste = () => this.handlePaste();
    const onFocus = (event: FocusEvent) => this.handleFieldFocus(event);
    const onBlur = (event: FocusEvent) => this.handleFieldBlur(event);

    document.addEventListener("keydown", onKeyDown, true);
    document.addEventListener("keyup", onKeyUp, true);
    if (this.keyboardTelemetry.capturePaste) {
      document.addEventListener("paste", onPaste, true);
    }
    if (this.keyboardTelemetry.captureFieldContext) {
      document.addEventListener("focus", onFocus, true);
      document.addEventListener("blur", onBlur, true);
    }

    if (this.keyboardTelemetry.captureSensors && this.privacy.collectionTier === "extended") {
      this.initKeyboardSensors();
    }

    this.cleanupHandlers.push(() => document.removeEventListener("keydown", onKeyDown, true));
    this.cleanupHandlers.push(() => document.removeEventListener("keyup", onKeyUp, true));
    if (this.keyboardTelemetry.capturePaste) {
      this.cleanupHandlers.push(() => document.removeEventListener("paste", onPaste, true));
    }
    if (this.keyboardTelemetry.captureFieldContext) {
      this.cleanupHandlers.push(() => document.removeEventListener("focus", onFocus, true));
      this.cleanupHandlers.push(() => document.removeEventListener("blur", onBlur, true));
    }
  }

  private handleKeyDown(event: KeyboardEvent): void {
    if (!this.keyboardTelemetry.enabled) return;
    if (!this.privacy.consentGranted) {
      this.keyboardSuppression.total += 1;
      this.keyboardSuppression.consent += 1;
      return;
    }

    const suppression = this.shouldSuppressKeyboard(event.target);
    if (suppression.suppressed) {
      this.keyboardSuppression.total += 1;
      if (suppression.reason === "route") this.keyboardSuppression.route += 1;
      if (suppression.reason === "password") this.keyboardSuppression.password += 1;
      if (suppression.reason === "redacted") this.keyboardSuppression.redacted += 1;
      return;
    }

    const code = event.code || "";
    const zoneId = mapZoneId(code);
    const keyClass = classifyKey(event);
    const zoneType = classifyZoneType(keyClass, code);
    const tsOrigin = this.getKeyboardOriginTimestamp();
    const tsKeydown = performance.now();
    const pressure = extractPressure(event);
    const source = resolveInputSource(event);
    const flags = buildKeyFlags(event);

    const tuple: KeystrokeEvent = [
      zoneId,
      zoneType,
      keyClass,
      tsOrigin,
      tsKeydown,
      0,
      pressure,
      source,
      flags
    ];

    const index = this.keyboardBuffer.length;
    this.keyboardBuffer.push(tuple);

    if (this.keyboardTelemetry.captureTiming) {
      this.keyboardTiming.push([index, tsKeydown, event.timeStamp, Date.now()]);
    }

    if (this.keyboardCurrentField && event.target === this.keyboardCurrentField.element) {
      this.keyboardCurrentField.keystroke_count += 1;
      if (keyClass === "BACKSPACE") {
        this.keyboardCurrentField.backspace_count += 1;
      }
    }

    const pending = this.keyboardPending.get(code) || [];
    pending.push(index);
    this.keyboardPending.set(code, pending);

    const maxSize = this.keyboardTelemetry.maxBufferSize || DEFAULT_KEYBOARD_TELEMETRY.maxBufferSize;
    if (this.keyboardBuffer.length > maxSize) {
      if (this.transmissionConfig.enabled) {
        this.keyboardBuffer.shift();
        this.keyboardDropped += 1;
      } else {
        void this.flushKeyboardBuffer();
      }
    }
  }

  private handleKeyUp(event: KeyboardEvent): void {
    if (!this.keyboardTelemetry.enabled) return;
    if (!this.privacy.consentGranted) return;
    const suppression = this.shouldSuppressKeyboard(event.target);
    if (suppression.suppressed) return;

    const code = event.code || "";
    const pending = this.keyboardPending.get(code);
    if (!pending || pending.length === 0) return;
    const index = pending.pop();
    if (pending.length === 0) {
      this.keyboardPending.delete(code);
    } else {
      this.keyboardPending.set(code, pending);
    }
    if (index === undefined) return;
    const tuple = this.keyboardBuffer[index];
    if (tuple) {
      tuple[5] = performance.now();
    }
  }

  private handlePaste(): void {
    if (!this.keyboardTelemetry.enabled) return;
    if (!this.privacy.consentGranted) return;
    this.keyboardPasteDetected = true;
    if (this.keyboardCurrentField) {
      this.keyboardCurrentField.paste_detected = true;
    }
  }

  private handleFieldFocus(event: FocusEvent): void {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    const suppression = this.shouldSuppressKeyboard(target);
    if (suppression.suppressed) return;
    if (!isTextInputElement(target)) return;

    const fieldKind = resolveFieldKind(target);
    const fieldIdHash = hashTextFast(
      target.getAttribute("data-kbio-field") ||
        target.getAttribute("name") ||
        target.getAttribute("id") ||
        target.getAttribute("aria-label") ||
        target.getAttribute("placeholder") ||
        `${target.tagName}:${(target as HTMLInputElement).type || "unknown"}`
    );

    this.keyboardCurrentField = {
      element: target,
      field_id_hash: fieldIdHash,
      field_kind: fieldKind,
      autocomplete_present: hasAutocomplete(target),
      masked_input: isPasswordInput(target),
      focus_ts_ms: performance.now(),
      blur_ts_ms: null,
      keystroke_count: 0,
      backspace_count: 0,
      paste_detected: false
    };
  }

  private handleFieldBlur(event: FocusEvent): void {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    if (!this.keyboardCurrentField || this.keyboardCurrentField.element !== target) return;

    this.keyboardCurrentField.blur_ts_ms = performance.now();
    const snapshot = this.buildFieldContextSnapshot(this.keyboardCurrentField);
    if (snapshot) {
      this.keyboardFieldContexts.push(snapshot);
    }
    this.keyboardCurrentField = null;
  }

  private buildFieldContextSnapshot(
    field: NonNullable<KBioClient["keyboardCurrentField"]>
  ): Record<string, unknown> | null {
    if (!this.keyboardTelemetry.captureFieldContext) return null;
    if (this.privacy.collectionTier === "minimal") {
      return {
        field_id_hash: field.field_id_hash,
        field_kind: field.field_kind,
        focus_ts_ms: field.focus_ts_ms,
        blur_ts_ms: field.blur_ts_ms
      };
    }

    return {
      field_id_hash: field.field_id_hash,
      field_kind: field.field_kind,
      autocomplete_present: field.autocomplete_present,
      masked_input: field.masked_input,
      focus_ts_ms: field.focus_ts_ms,
      blur_ts_ms: field.blur_ts_ms,
      keystroke_count_bucket: bucketCount(field.keystroke_count, [0, 1, 5, 20, 50]),
      backspace_count_bucket: bucketCount(field.backspace_count, [0, 1, 2, 10]),
      paste_detected: field.paste_detected || this.keyboardPasteDetected
    };
  }

  private async flushKeyboardBuffer(keepalive?: boolean): Promise<void> {
    if (!this.keyboardBuffer.length) return;
    await this.ensureIdentityReady();
    if (!this.orgId && !this.config.orgId) return;
    if (!this.workspaceId && !this.config.workspaceId) return;

    const orgId = this.orgId ?? this.config.orgId;
    const workspaceId = this.workspaceId ?? this.config.workspaceId;
    if (!orgId || !workspaceId) return;

    const payload = this.buildKeyboardPayload();
    if (!payload) return;

    const ok = await this.safeExecute(async () => {
      await this.postJson(
        this.keyboardTelemetry.endpointPath || DEFAULT_KEYBOARD_TELEMETRY.endpointPath,
        payload,
        keepalive
      );
      return true;
    });

    const shouldEmit = ok || this.config.emitAttemptedEvents;
    if (ok) {
      this.keyboardBuffer = [];
      this.keyboardTiming = [];
      this.keyboardFieldContexts = [];
      this.keyboardPasteDetected = false;
      this.keyboardDropped = 0;
      this.keyboardBatchId = createId("kb_k");
    }
    if (shouldEmit) {
      this.emit({
        id: createId("keyboard"),
        type: "keyboard",
        name: ok ? "keyboard_alpha_sent" : "keyboard_alpha_built",
        timestamp: new Date().toISOString(),
        payload
      });
    }
  }

  private buildKeyboardPayload(): Record<string, unknown> | null {
    if (!this.keyboardBuffer.length) return null;

    const tier = this.privacy.collectionTier;
    const telemetry: Record<string, unknown> = {
      batch_id: this.keyboardBatchId,
      events: this.keyboardBuffer
    };

    if (this.keyboardTelemetry.captureTiming) {
      telemetry.timing = this.keyboardTiming;
    }

    if (this.keyboardTelemetry.captureFieldContext) {
      const fieldContext =
        this.keyboardCurrentField && this.keyboardCurrentField.element
          ? this.buildFieldContextSnapshot(this.keyboardCurrentField)
          : null;
      const contexts = [...this.keyboardFieldContexts];
      if (fieldContext) contexts.push(fieldContext);
      if (contexts.length) {
        telemetry.field_context = contexts;
      }
    }

    if (this.keyboardTelemetry.captureSensors && tier === "extended") {
      telemetry.sensors = this.keyboardSensors;
    }

    telemetry.suppression = {
      keyboard_suppressed_events: this.keyboardSuppression.total,
      consent: this.keyboardSuppression.consent,
      redacted: this.keyboardSuppression.redacted,
      password: this.keyboardSuppression.password,
      route: this.keyboardSuppression.route
    };
    telemetry.integrity = {
      dropped_counts: {
        keyboard: this.keyboardDropped
      }
    };

    return {
      device_client_id: this.deviceId,
      fingerprint_id: createId("fp_kb"),
      keyboard_alpha_payload: {
        telemetry: {
          keyboard: telemetry
        }
      },
      org_id: this.orgId ?? this.config.orgId,
      workspace_id: this.workspaceId ?? this.config.workspaceId
    };
  }

  private shouldSuppressKeyboard(target: EventTarget | null): { suppressed: boolean; reason?: string } {
    this.collectionSuppressed = this.isCollectionSuppressed(location.pathname || "/");
    if (this.collectionSuppressed) {
      return { suppressed: true, reason: "route" };
    }
    if (this.isRedactedRoute()) {
      return { suppressed: true, reason: "route" };
    }
    if (!(target instanceof HTMLElement)) return { suppressed: false };
    if (!this.keyboardTelemetry.capturePasswordFields && isPasswordInput(target)) {
      return { suppressed: true, reason: "password" };
    }
    if (isRedactedElement(target)) return { suppressed: true, reason: "redacted" };
    return { suppressed: false };
  }

  private isRedactedRoute(): boolean {
    const routes = this.keyboardTelemetry.redactRoutes || [];
    if (!routes.length) return false;
    const path = location.pathname || "/";
    return routes.some((route) => path.startsWith(route));
  }

  private getKeyboardOriginTimestamp(): number {
    if (!this.keyboardOriginTs) {
      this.keyboardOriginTs = Date.now();
    }
    return this.keyboardOriginTs;
  }

  private initKeyboardSensors(): void {
    const onOrientation = (event: DeviceOrientationEvent) => {
      this.keyboardSensors.orientation = {
        timestamp: performance.now(),
        alpha: event.alpha,
        beta: event.beta,
        gamma: event.gamma,
        absolute: event.absolute
      };
    };
    const onMotion = (event: DeviceMotionEvent) => {
      this.keyboardSensors.motion = {
        timestamp: performance.now(),
        accelerationX: event.acceleration?.x ?? null,
        accelerationY: event.acceleration?.y ?? null,
        accelerationZ: event.acceleration?.z ?? null,
        accelerationIncludingGravityX: event.accelerationIncludingGravity?.x ?? null,
        accelerationIncludingGravityY: event.accelerationIncludingGravity?.y ?? null,
        accelerationIncludingGravityZ: event.accelerationIncludingGravity?.z ?? null,
        rotationRateAlpha: event.rotationRate?.alpha ?? null,
        rotationRateBeta: event.rotationRate?.beta ?? null,
        rotationRateGamma: event.rotationRate?.gamma ?? null,
        interval: event.interval
      };
    };

    window.addEventListener("deviceorientation", onOrientation);
    window.addEventListener("devicemotion", onMotion);
    this.cleanupHandlers.push(() => window.removeEventListener("deviceorientation", onOrientation));
    this.cleanupHandlers.push(() => window.removeEventListener("devicemotion", onMotion));

    if ("ondeviceorientationabsolute" in window) {
      const onScreen = () => {
        this.keyboardSensors.screen = {
          timestamp: performance.now(),
          type: window.screen.orientation?.type,
          angle: window.screen.orientation?.angle
        };
      };
      window.addEventListener("orientationchange", onScreen);
      this.cleanupHandlers.push(() => window.removeEventListener("orientationchange", onScreen));
    }
  }

  private setupMouseCollector(): void {
    const onMove = (event: PointerEvent | MouseEvent | TouchEvent) => this.handlePointerMove(event);
    const onDown = (event: PointerEvent | MouseEvent | TouchEvent) => this.handlePointerDown(event);
    const onUp = (event: PointerEvent | MouseEvent | TouchEvent) => this.handlePointerUp(event);
    const onWheel = (event: WheelEvent) => this.handleWheel(event);

    if ("PointerEvent" in window) {
      document.addEventListener("pointermove", onMove, { passive: true, capture: true });
      document.addEventListener("pointerdown", onDown, { passive: true, capture: true });
      document.addEventListener("pointerup", onUp, { passive: true, capture: true });
    } else {
      document.addEventListener("mousemove", onMove, { passive: true, capture: true });
      document.addEventListener("mousedown", onDown, { passive: true, capture: true });
      document.addEventListener("mouseup", onUp, { passive: true, capture: true });
      document.addEventListener("touchmove", onMove, { passive: true, capture: true });
      document.addEventListener("touchstart", onDown, { passive: true, capture: true });
      document.addEventListener("touchend", onUp, { passive: true, capture: true });
    }

    document.addEventListener("wheel", onWheel, { passive: true, capture: true });

    this.cleanupHandlers.push(() => document.removeEventListener("pointermove", onMove, true));
    this.cleanupHandlers.push(() => document.removeEventListener("pointerdown", onDown, true));
    this.cleanupHandlers.push(() => document.removeEventListener("pointerup", onUp, true));
    this.cleanupHandlers.push(() => document.removeEventListener("mousemove", onMove, true));
    this.cleanupHandlers.push(() => document.removeEventListener("mousedown", onDown, true));
    this.cleanupHandlers.push(() => document.removeEventListener("mouseup", onUp, true));
    this.cleanupHandlers.push(() => document.removeEventListener("touchmove", onMove, true));
    this.cleanupHandlers.push(() => document.removeEventListener("touchstart", onDown, true));
    this.cleanupHandlers.push(() => document.removeEventListener("touchend", onUp, true));
    this.cleanupHandlers.push(() => document.removeEventListener("wheel", onWheel, true));
  }

  private handlePointerMove(event: PointerEvent | MouseEvent | TouchEvent): void {
    if (!this.mouseTelemetry.enabled) return;
    if (!this.privacy.consentGranted) {
      this.mouseSuppression.total += 1;
      this.mouseSuppression.consent += 1;
      return;
    }
    const target = resolveEventTarget(event);
    const suppression = this.shouldSuppressMouse(target);
    if (suppression.suppressed) {
      this.mouseSuppression.total += 1;
      if (suppression.reason === "route") this.mouseSuppression.route += 1;
      if (suppression.reason === "redacted") this.mouseSuppression.redacted += 1;
      return;
    }

    const now = performance.now();
    const sampleInterval = 1000 / (this.mouseTelemetry.sampleHz || DEFAULT_MOUSE_TELEMETRY.sampleHz);
    if (now - this.mouseLastSamplePerf < sampleInterval) {
      if (this.mouseCurrentGesture) {
        this.resetMouseIdleTimer();
      }
      return;
    }
    this.mouseLastSamplePerf = now;

    const point = extractPointerPoint(event);
    if (!point) return;
    const trusted = event.isTrusted === true;
    this.recordGesturePoint(point.x, point.y, extractPointerPressure(event));

    if (!this.mouseCurrentGesture) {
      this.startGesture(point.x, point.y, now, trusted);
    } else {
      this.updateGesture(point.x, point.y, now, trusted);
    }
    this.resetMouseIdleTimer();
  }

  private handlePointerDown(event: PointerEvent | MouseEvent | TouchEvent): void {
    if (!this.mouseTelemetry.enabled || !this.privacy.consentGranted) return;
    const target = resolveEventTarget(event);
    const suppression = this.shouldSuppressMouse(target);
    if (suppression.suppressed) return;

    const now = performance.now();
    const point = extractPointerPoint(event);
    if (!point) return;
    const trusted = event.isTrusted === true;
    this.recordGesturePoint(point.x, point.y, extractPointerPressure(event));

    if (this.mouseCurrentGesture) {
      this.endGesture(now, 0, trusted);
    }
    this.startGesture(point.x, point.y, now, trusted);
    this.resetMouseIdleTimer();
  }

  private handlePointerUp(event: PointerEvent | MouseEvent | TouchEvent): void {
    if (!this.mouseTelemetry.enabled || !this.privacy.consentGranted) return;
    const target = resolveEventTarget(event);
    const suppression = this.shouldSuppressMouse(target);
    if (suppression.suppressed) return;

    const now = performance.now();
    const clickType = classifyClickType(event, this.mouseCurrentGesture);
    this.endGesture(now, clickType, event.isTrusted === true);
  }

  private handleWheel(event: WheelEvent): void {
    if (!this.mouseTelemetry.enabled || !this.privacy.consentGranted) return;
    const target = resolveEventTarget(event);
    const suppression = this.shouldSuppressMouse(target);
    if (suppression.suppressed) return;

    const now = performance.now();
    const trusted = event.isTrusted === true;
    const scrollDelta = normalizeWheelDelta(event);
    if (this.mouseCurrentGesture) {
      this.endGesture(now, 0, trusted);
    }
    this.startGesture(0, 0, now, trusted);
    if (this.mouseCurrentGesture) {
      this.mouseCurrentGesture.scrollDelta = scrollDelta;
    }
    this.endGesture(now + 1, 4, trusted);
  }

  private startGesture(x: number, y: number, now: number, trusted: boolean): void {
    this.mouseCurrentGesture = {
      originTs: Date.now(),
      startPerf: now,
      lastPerf: now,
      startX: x,
      startY: y,
      lastX: x,
      lastY: y,
      pathLength: 0,
      pointCount: 1,
      peakVelocity: 0,
      peakAccel: 0,
      prevVelocity: 0,
      prevAccel: 0,
      jerkEnergy: 0,
      angleSum: 0,
      lastAngle: null,
      clickType: 0,
      scrollDelta: 0,
      trusted
    };
  }

  private updateGesture(x: number, y: number, now: number, trusted: boolean): void {
    const gesture = this.mouseCurrentGesture;
    if (!gesture) return;
    gesture.trusted = gesture.trusted && trusted;

    const dx = x - gesture.lastX;
    const dy = y - gesture.lastY;
    const dt = Math.max(1, now - gesture.lastPerf);
    const dist = Math.hypot(dx, dy);
    gesture.pathLength += dist;
    gesture.pointCount += 1;

    const velocity = dist / dt;
    gesture.peakVelocity = Math.max(gesture.peakVelocity, velocity);
    const accel = Math.abs((velocity - gesture.prevVelocity) / dt);
    const jerk = Math.abs(accel - gesture.prevAccel) / dt;
    gesture.peakAccel = Math.max(gesture.peakAccel, accel);
    if (Number.isFinite(jerk)) {
      gesture.jerkEnergy += jerk;
    }
    gesture.prevAccel = accel;
    gesture.prevVelocity = velocity;

    const angle = Math.atan2(dy, dx);
    if (gesture.lastAngle !== null) {
      let delta = Math.abs(angle - gesture.lastAngle);
      if (delta > Math.PI) delta = 2 * Math.PI - delta;
      gesture.angleSum += delta;
    }
    gesture.lastAngle = angle;

    gesture.lastX = x;
    gesture.lastY = y;
    gesture.lastPerf = now;

    const duration = now - gesture.startPerf;
    if (duration > (this.mouseTelemetry.maxDurationMs || DEFAULT_MOUSE_TELEMETRY.maxDurationMs)) {
      this.endGesture(now, 0);
    }
  }

  private endGesture(now: number, clickType: number, trusted = true): void {
    if (this.mouseIdleTimer !== null) {
      window.clearTimeout(this.mouseIdleTimer);
      this.mouseIdleTimer = null;
    }
    const gesture = this.mouseCurrentGesture;
    if (!gesture) return;
    gesture.trusted = gesture.trusted && trusted;

    const duration = Math.max(0, now - gesture.startPerf);
    const displacement = Math.hypot(gesture.lastX - gesture.startX, gesture.lastY - gesture.startY);
    const pathLength = gesture.pathLength;
    const avgVelocity = duration > 0 ? pathLength / duration : 0;
    const curvatureRatio = displacement > 0 ? pathLength / displacement : 0;
    const tremor = pathLength > 0 ? gesture.angleSum / pathLength : 0;
    const overshoot = displacement > 0 ? Math.max(0, (pathLength - displacement) / displacement) : 0;
    const jerkEnergy = gesture.jerkEnergy;

    const minPath = this.mouseTelemetry.minPathPx || DEFAULT_MOUSE_TELEMETRY.minPathPx;
    const minDuration = this.mouseTelemetry.minDurationMs || DEFAULT_MOUSE_TELEMETRY.minDurationMs;
    const hasDuration = duration >= minDuration;
    const hasMovement = pathLength >= minPath && gesture.pointCount > 1;
    const shouldKeep = hasDuration && (clickType !== 0 || hasMovement);
    if (shouldKeep) {
      const tuple: MouseGestureTuple = [
        gesture.originTs,
        Math.round(duration),
        round2(pathLength),
        round2(displacement),
        round2(avgVelocity),
        round2(gesture.peakVelocity),
        round2(gesture.peakAccel),
        round2(jerkEnergy),
        round2(curvatureRatio),
        round2(tremor),
        round2(overshoot),
        clickType,
        round2(gesture.scrollDelta),
        gesture.trusted ? 1 : 0
      ];
      this.pushMouseGesture(tuple);
    } else {
      this.mouseDropped += 1;
    }

    this.mouseCurrentGesture = null;
  }

  private pushMouseGesture(tuple: MouseGestureTuple): void {
    if (this.mouseBuffer.length >= (this.mouseTelemetry.maxBufferSize || DEFAULT_MOUSE_TELEMETRY.maxBufferSize)) {
      this.mouseBuffer.shift();
      this.mouseDropped += 1;
    }
    this.mouseBuffer.push(tuple);
    if (this.mouseBuffer.length >= (this.mouseTelemetry.maxBufferSize || DEFAULT_MOUSE_TELEMETRY.maxBufferSize)) {
      if (!this.transmissionConfig.enabled) {
        void this.flushMouseBuffer();
      }
    }
  }

  private recordGesturePoint(x: number, y: number, pressure: number): void {
    const maxPoints = 200;
    this.gesturePointBuffer.push({
      x,
      y,
      pressure,
      ts: Date.now()
    });
    if (this.gesturePointBuffer.length > maxPoints) {
      this.gesturePointBuffer.splice(0, this.gesturePointBuffer.length - maxPoints);
    }
  }

  private resetMouseIdleTimer(): void {
    if (this.mouseIdleTimer !== null) {
      window.clearTimeout(this.mouseIdleTimer);
    }
    const idle = this.mouseTelemetry.idleThresholdMs || DEFAULT_MOUSE_TELEMETRY.idleThresholdMs;
    this.mouseIdleTimer = window.setTimeout(() => {
      const now = performance.now();
      this.endGesture(now, 0);
    }, idle);
  }

  private async flushMouseBuffer(keepalive?: boolean): Promise<void> {
    if (!this.mouseBuffer.length) return;
    await this.ensureIdentityReady();
    const orgId = this.orgId ?? this.config.orgId;
    const workspaceId = this.workspaceId ?? this.config.workspaceId;
    if (!orgId || !workspaceId) return;

    const payload = this.buildMousePayload();
    if (!payload) return;

    const ok = await this.safeExecute(async () => {
      await this.postJson(
        this.mouseTelemetry.endpointPath || DEFAULT_MOUSE_TELEMETRY.endpointPath,
        payload,
        keepalive
      );
      return true;
    });

    const shouldEmit = ok || this.config.emitAttemptedEvents;
    if (ok) {
      this.mouseBuffer = [];
      this.mouseDropped = 0;
      this.mouseBatchId = createId("kb_m");
    }
    if (shouldEmit) {
      this.emit({
        id: createId("mouse"),
        type: "mouse",
        name: ok ? "mouse_alpha_sent" : "mouse_alpha_built",
        timestamp: new Date().toISOString(),
        payload
      });
    }
  }

  private buildMousePayload(): Record<string, unknown> | null {
    if (!this.mouseBuffer.length) return null;

    const batchAggregates = this.buildMouseBatchAggregates(this.mouseBuffer);

    const payload = {
      device_client_id: this.deviceId,
      fingerprint_id: createId("fp_m"),
      mouse_alpha_payload: {
        telemetry: {
          mouse: {
            batch_id: this.mouseBatchId,
            gestures: this.mouseBuffer,
            batch_aggregates: batchAggregates,
            suppression: {
              mouse_suppressed_events: this.mouseSuppression.total,
              consent: this.mouseSuppression.consent,
              redacted: this.mouseSuppression.redacted,
              route: this.mouseSuppression.route
            },
            integrity: {
              dropped_counts: {
                mouse: this.mouseDropped
              }
            }
          }
        }
      },
      org_id: this.orgId ?? this.config.orgId,
      workspace_id: this.workspaceId ?? this.config.workspaceId
    };

    return payload;
  }

  private shouldSuppressMouse(target: EventTarget | null): { suppressed: boolean; reason?: string } {
    this.collectionSuppressed = this.isCollectionSuppressed(location.pathname || "/");
    if (this.collectionSuppressed) {
      return { suppressed: true, reason: "route" };
    }
    const routes = this.mouseTelemetry.redactRoutes || [];
    if (routes.length) {
      const path = location.pathname || "/";
      if (routes.some((route) => path.startsWith(route))) {
        return { suppressed: true, reason: "route" };
      }
    }
    if (!(target instanceof HTMLElement)) return { suppressed: false };
    if (isRedactedElement(target)) return { suppressed: true, reason: "redacted" };
    return { suppressed: false };
  }

  private setupTransmissionManager(): void {
    this.collectionSuppressed = this.isCollectionSuppressed(location.pathname || "/");
    this.applyTransmissionConfig();
    this.setupTransmissionVisibilityHandling();
    this.setupPageConfigWatcher();
  }

  private applyTransmissionConfig(): void {
    const resolved = this.resolveTransmissionConfig();
    this.activeTransmissionConfig = resolved;

    this.detachCriticalActions();
    if (!this.collectionSuppressed && resolved.criticalActions.length) {
      this.attachCriticalActions(resolved.criticalActions);
    }

    if (!this.collectionSuppressed && resolved.autoSend) {
      this.startTransmissionTimer(resolved.sendIntervalMs);
    } else {
      this.stopTransmissionTimer();
    }
  }

  private resolveTransmissionConfig(): Required<TransmissionConfig> {
    const base = {
      ...DEFAULT_TRANSMISSION,
      ...this.transmissionConfig,
      criticalActions: this.transmissionConfig.criticalActions || DEFAULT_TRANSMISSION.criticalActions,
      pageConfigs: this.transmissionConfig.pageConfigs || DEFAULT_TRANSMISSION.pageConfigs
    };

    const override = this.matchPageConfig(base.pageConfigs);
    const merged = override
      ? {
          ...base,
          ...override.overrides,
          criticalActions: override.overrides.criticalActions || base.criticalActions
        }
      : base;

    const path = location.pathname || "/";
    if (matchesRouteList(path, merged.continuousAuthDisabledRoutes || [])) {
      return {
        ...merged,
        autoSend: false
      };
    }

    return merged;
  }

  private matchPageConfig(
    configs: PageTransmissionConfig[]
  ): PageTransmissionConfig | null {
    if (!configs.length) return null;
    const path = location.pathname || "/";
    for (const config of configs) {
      if (matchesPattern(path, config.urlPattern, config.match)) {
        return config;
      }
    }
    return null;
  }

  private isCollectionSuppressed(path: string): boolean {
    const routes = this.config.collectionDisabledRoutes || DEFAULT_CONFIG.collectionDisabledRoutes;
    if (!routes.length) return false;
    return matchesRouteList(path, routes);
  }

  private setupPageConfigWatcher(): void {
    const handler = () => {
      const path = location.pathname || "/";
      if (path === this.currentPath) return;
      this.currentPath = path;
      this.collectionSuppressed = this.isCollectionSuppressed(path);
      this.applyTransmissionConfig();
      if (!this.collectionSuppressed) {
        void this.captureDeviceAlpha();
        if (!this.transmissionConfig.enabled) {
          void this.captureNetworkAlpha();
        }
      }
    };
    this.currentPath = location.pathname || "/";
    window.addEventListener("popstate", handler);
    window.addEventListener("hashchange", handler);
    window.addEventListener("kbio:locationchange", handler as EventListener);
    this.cleanupHandlers.push(() => window.removeEventListener("popstate", handler));
    this.cleanupHandlers.push(() => window.removeEventListener("hashchange", handler));
    this.cleanupHandlers.push(() => window.removeEventListener("kbio:locationchange", handler as EventListener));

    if (!this.historyPatched) {
      patchHistoryForLocationChange();
      this.historyPatched = true;
    }
  }

  private setupTransmissionVisibilityHandling(): void {
    if (!this.activeTransmissionConfig?.pauseOnHidden) return;
    this.transmissionPaused = document.hidden;
    const handler = () => {
      if (document.hidden) {
        this.transmissionPaused = true;
      } else {
        this.transmissionPaused = false;
      }
    };
    document.addEventListener("visibilitychange", handler);
    this.cleanupHandlers.push(() => document.removeEventListener("visibilitychange", handler));
  }

  private startTransmissionTimer(intervalMs: number): void {
    if (this.transmissionTimer !== null) {
      window.clearInterval(this.transmissionTimer);
    }
    const resolvedInterval = Math.max(1000, intervalMs || DEFAULT_TRANSMISSION.sendIntervalMs);
    this.transmissionTimer = window.setInterval(() => {
      if (this.transmissionPaused) return;
      void this.triggerTransmission("continuous");
    }, resolvedInterval);
  }

  private stopTransmissionTimer(): void {
    if (this.transmissionTimer === null) return;
    window.clearInterval(this.transmissionTimer);
    this.transmissionTimer = null;
  }

  private attachCriticalActions(actions: CriticalAction[]): void {
    const grouped = new Map<string, CriticalAction[]>();
    actions.forEach((action) => {
      const eventType = action.event || "click";
      const list = grouped.get(eventType) || [];
      list.push(action);
      grouped.set(eventType, list);
    });

    grouped.forEach((actionList, eventType) => {
      const handler = (event: Event) => {
        const target = event.target as Element | null;
        if (!target) return;
        for (const action of actionList) {
          if (action.urlPattern && !matchesPattern(location.pathname || "/", action.urlPattern, action.match)) {
            continue;
          }
          if (target.closest(action.selector)) {
            this.debugLog("critical action triggered", {
              action: action.name,
              event: eventType,
              selector: action.selector,
              url_pattern: action.urlPattern,
              match: action.match || "prefix",
              target: target instanceof HTMLElement
                ? {
                    tag: target.tagName,
                    id: target.id || undefined,
                    class: target.className || undefined
                  }
                : { tag: target.tagName }
            });
            void this.triggerTransmission("single_event", action.name);
            break;
          }
        }
      };
      document.addEventListener(eventType, handler, true);
      this.criticalActionHandlers.set(eventType, handler);
    });
  }

  private detachCriticalActions(): void {
    this.criticalActionHandlers.forEach((handler, eventType) => {
      document.removeEventListener(eventType, handler, true);
    });
    this.criticalActionHandlers.clear();
  }

  private async triggerTransmission(
    mode: "continuous" | "single_event",
    action?: string
  ): Promise<void> {
    const actionName = action || "unspecified_action";
    const logCriticalSkip = (reason: string, extra: Record<string, unknown> = {}): void => {
      if (mode !== "single_event") return;
      this.debugLog("critical transmission skipped", {
        action: actionName,
        reason,
        ...extra
      });
    };

    const activeConfig = this.activeTransmissionConfig;
    if (!activeConfig?.enabled) {
      logCriticalSkip("disabled");
      return;
    }
    this.collectionSuppressed = this.isCollectionSuppressed(location.pathname || "/");
    if (this.collectionSuppressed) {
      logCriticalSkip("collection_suppressed", { path: location.pathname || "/" });
      return;
    }
    await this.ensureIdentityReady();
    if (!this.privacy.consentGranted) {
      logCriticalSkip("consent_denied");
      return;
    }
    if (!this.orgId && !this.config.orgId) {
      logCriticalSkip("missing_org_id");
      return;
    }
    if (!this.workspaceId && !this.config.workspaceId) {
      logCriticalSkip("missing_workspace_id");
      return;
    }
    const hasUserIdentity = this.hasUserIdentity();
    const hasUsernameIdentity = this.hasUsernameIdentity();
    if (activeConfig.requireUserIdentity && !hasUserIdentity && !hasUsernameIdentity) {
      this.diagnostics.identity.last_error = "missing_user_identity";
      this.debugLog("transmission skipped: missing user identity", {
        session_id: this.sessionId,
        session_pulse: this.pulseId,
        has_user_identity: hasUserIdentity,
        has_username_identity: hasUsernameIdentity,
        username_value_mode: this.usernameValueMode,
        username_selectors: this.usernameSelectors.length
      });
      logCriticalSkip("missing_user_identity", {
        has_user_identity: hasUserIdentity,
        has_username_identity: hasUsernameIdentity
      });
      return;
    }
    if (
      mode === "continuous" &&
      this.lastContinuousTransmissionMs !== null &&
      Date.now() - this.lastContinuousTransmissionMs < activeConfig.minContinuousIntervalMs
    ) {
      return;
    }
    if (
      this.keyboardTelemetry.enabled &&
      activeConfig.minKeyboardEventsForPulse > 0 &&
      this.getKeyboardEventCountForTransmission() < activeConfig.minKeyboardEventsForPulse
    ) {
      return;
    }
    if (this.transmissionInFlight) {
      this.transmissionPending = { mode, action };
      if (mode === "single_event") {
        this.debugLog("critical transmission queued", {
          action: actionName
        });
      }
      return;
    }

    this.transmissionInFlight = true;
    this.incrementPulse();
    const payload = this.buildTransmissionPayload(mode, action);
    if (!payload) {
      logCriticalSkip("payload_build_failed");
      this.transmissionInFlight = false;
      return;
    }

    const ok = await this.safeExecute(async () => {
      await this.postJson(activeConfig.endpointPath || DEFAULT_TRANSMISSION.endpointPath, payload);
      return true;
    });

    if (ok) {
      this.resetBehavioralBuffers();
      this.lastTransmissionMs = Date.now();
      if (mode === "continuous") {
        this.lastContinuousTransmissionMs = this.lastTransmissionMs;
      }
      this.scheduleDecisionPolling(payload);
    }
    if (ok || this.config.emitAttemptedEvents) {
      this.emit({
        id: createId("telemetry"),
        type: "telemetry",
        name: ok ? "telemetry_sent" : "telemetry_built",
        timestamp: new Date().toISOString(),
        payload
      });
    }

    this.transmissionInFlight = false;
    if (this.transmissionPending) {
      const pending = this.transmissionPending;
      this.transmissionPending = null;
      void this.triggerTransmission(pending.mode, pending.action);
    }
  }

  private scheduleDecisionPolling(payload: Record<string, unknown>): void {
    if (!this.decisionPolling.enabled) return;
    if (!isBrowser()) return;

    const sessionId = String(payload.session_id || "");
    const sessionPulse = Number(payload.session_pulse || 0);
    if (!sessionId) return;
    const key = this.buildDecisionKey(sessionId, sessionPulse);
    if (
      this.decisionOutputs.has(key) ||
      this.decisionAttempts.has(key) ||
      this.decisionUserIdWaits.has(key)
    ) {
      return;
    }

    const request = this.buildDecisionRequest(sessionId, sessionPulse, payload);
    if (!request) {
      if (this.decisionPolling.userIdStorageKey || this.decisionPolling.userUuidStorageKey) {
        this.debugLog("decision waiting for user identity", {
          session_id: sessionId,
          session_pulse: sessionPulse
        });
        this.waitForDecisionUserId(key, sessionId, sessionPulse, payload);
        return;
      }
      this.emit({
        id: createId("decision"),
        type: "decision",
        name: "decision_skipped",
        timestamp: new Date().toISOString(),
        payload: {
          session_id: sessionId,
          session_pulse: sessionPulse,
          reason: "missing_user_identity"
        }
      });
      return;
    }

    this.decisionAttempts.set(key, 0);
    window.setTimeout(() => {
      void this.runDecisionPolling(key, request);
    }, this.decisionPolling.delayMs);
  }

  private async runDecisionPolling(
    key: string,
    request: Record<string, unknown>
  ): Promise<void> {
    if (this.decisionOutputs.has(key)) {
      this.decisionAttempts.delete(key);
      return;
    }
    const attempt = (this.decisionAttempts.get(key) || 0) + 1;
    this.decisionAttempts.set(key, attempt);
    this.debugLog("decision polling attempt", {
      key,
      attempt,
      request
    });

    const response = await this.safeExecute(() =>
      this.postJson<Record<string, unknown>>(this.decisionPolling.endpointPath, request)
    );

    if (response) {
      this.decisionOutputs.set(key, response);
      this.decisionAttempts.delete(key);
      this.debugLog("decision received", {
        key,
        attempt,
        response
      });
      this.emit({
        id: createId("decision"),
        type: "decision",
        name: "decision_received",
        timestamp: new Date().toISOString(),
        payload: {
          session_id: request.session_id,
          session_pulse: request.session_pulse,
          response,
          request
        }
      });
      return;
    }

    if (attempt >= this.decisionPolling.maxAttempts) {
      this.decisionAttempts.delete(key);
      this.debugLog("decision failed", {
        key,
        attempts: attempt
      });
      this.emit({
        id: createId("decision"),
        type: "decision",
        name: "decision_failed",
        timestamp: new Date().toISOString(),
        payload: {
          session_id: request.session_id,
          session_pulse: request.session_pulse,
          attempts: attempt
        }
      });
      return;
    }

    window.setTimeout(() => {
      void this.runDecisionPolling(key, request);
    }, this.decisionPolling.intervalMs);
  }

  private waitForDecisionUserId(
    key: string,
    sessionId: string,
    sessionPulse: number,
    payload: Record<string, unknown>
  ): void {
    const attempt = (this.decisionUserIdWaits.get(key) || 0) + 1;
    this.decisionUserIdWaits.set(key, attempt);
    const userId = this.resolveDecisionUserId();
    const userUuid = this.resolveDecisionUserUuid();
    if (userId || userUuid) {
      this.decisionUserIdWaits.delete(key);
      const request = this.buildDecisionRequest(sessionId, sessionPulse, payload);
      if (request) {
        this.decisionAttempts.set(key, 0);
        window.setTimeout(() => {
          void this.runDecisionPolling(key, request);
        }, this.decisionPolling.delayMs);
      }
      return;
    }

    if (attempt >= this.decisionPolling.maxAttempts) {
      this.decisionUserIdWaits.delete(key);
      this.emit({
        id: createId("decision"),
        type: "decision",
        name: "decision_skipped",
        timestamp: new Date().toISOString(),
        payload: {
          session_id: sessionId,
          session_pulse: sessionPulse,
          reason: "missing_user_identity"
        }
      });
      return;
    }

    window.setTimeout(() => {
      this.waitForDecisionUserId(key, sessionId, sessionPulse, payload);
    }, this.decisionPolling.intervalMs);
  }

  private buildDecisionKey(sessionId: string, sessionPulse: number): string {
    return `${sessionId}:${sessionPulse}`;
  }

  private resolveDecisionUserId(): number | string | null {
    if (typeof this.decisionPolling.userId === "number" && Number.isFinite(this.decisionPolling.userId)) {
      if (this.decisionPolling.userId > 0) return this.decisionPolling.userId;
    }
    if (typeof this.decisionPolling.userId === "string" && this.decisionPolling.userId.trim()) {
      const trimmed = this.decisionPolling.userId.trim();
      const parsed = Number(trimmed);
      if (Number.isFinite(parsed) && parsed > 0) return parsed;
      return trimmed;
    }
    if (this.decisionPolling.userIdProvider) {
      try {
        const provided = this.decisionPolling.userIdProvider();
        if (typeof provided === "number") {
          if (Number.isFinite(provided) && provided > 0) return provided;
        }
        if (typeof provided === "string") {
          const trimmed = provided.trim();
          if (!trimmed) return null;
          const parsed = Number(trimmed);
          if (Number.isFinite(parsed) && parsed > 0) return parsed;
          return trimmed;
        }
      } catch (error) {
        this.debugLog("decision user id provider error", error);
      }
    }
    if (this.identityUser?.user_id !== undefined && this.identityUser?.user_id !== null) {
      const value = this.identityUser.user_id;
      if (typeof value === "number" && Number.isFinite(value) && value > 0) return value;
      if (typeof value === "string") {
        const trimmed = value.trim();
        if (!trimmed) return null;
        const parsed = Number(trimmed);
        if (Number.isFinite(parsed) && parsed > 0) return parsed;
        return trimmed;
      }
    }
    if (this.decisionPolling.userIdStorageKey && isBrowser()) {
      try {
        const stored = window.localStorage.getItem(this.decisionPolling.userIdStorageKey);
        if (stored) {
          const parsed = Number(stored);
          if (Number.isFinite(parsed) && parsed > 0) return parsed;
          if (stored.trim()) return stored.trim();
        }
      } catch (error) {
        this.debugLog("decision user id storage error", error);
      }
    }
    return null;
  }

  private resolveDecisionUserUuid(): string | null {
    if (typeof this.decisionPolling.userUuid === "string" && this.decisionPolling.userUuid.trim()) {
      return this.decisionPolling.userUuid.trim();
    }
    if (this.decisionPolling.userUuidProvider) {
      try {
        const provided = this.decisionPolling.userUuidProvider();
        if (typeof provided === "string" && provided.trim()) return provided.trim();
      } catch (error) {
        this.debugLog("decision user uuid provider error", error);
      }
    }
    if (this.identityUser?.user_uuid && this.identityUser.user_uuid.trim()) {
      return this.identityUser.user_uuid.trim();
    }
    if (this.decisionPolling.userUuidStorageKey && isBrowser()) {
      try {
        const stored = window.localStorage.getItem(this.decisionPolling.userUuidStorageKey);
        if (stored && stored.trim()) return stored.trim();
      } catch (error) {
        this.debugLog("decision user uuid storage error", error);
      }
    }
    return null;
  }

  private buildDecisionRequest(
    sessionId: string,
    sessionPulse: number,
    payload: Record<string, unknown>
  ): Record<string, unknown> | null {
    const userId = this.resolveDecisionUserId();
    const userUuid = this.resolveDecisionUserUuid();
    if (!userId && !userUuid) {
      this.debugLog("decision request skipped: missing user identity", {
        session_id: sessionId,
        session_pulse: sessionPulse
      });
      return null;
    }

    const request: Record<string, unknown> = {
      session_id: sessionId,
      session_pulse: sessionPulse,
      device_client_id: payload.device_client_id,
      user_id: userId ?? undefined,
      user_uuid: userUuid ?? undefined,
      include_vectors: this.decisionPolling.includeVectors,
      mode: typeof payload.mode === "string" ? payload.mode : undefined,
      action: typeof payload.action === "string" ? payload.action : undefined
    };

    const orgId = (payload.org_id as string | undefined) ?? this.orgId ?? this.config.orgId;
    const workspaceId =
      (payload.workspace_id as string | undefined) ?? this.workspaceId ?? this.config.workspaceId;
    if (typeof orgId === "string") request.org_id = orgId;
    if (typeof workspaceId === "string") request.workspace_id = workspaceId;

    if (!request.org_id && this.config.orgCode) request.org_code = this.config.orgCode;
    if (!request.workspace_id && this.config.workspaceCode) request.workspace_code = this.config.workspaceCode;

    return request;
  }

  private buildTransmissionPayload(
    mode: "continuous" | "single_event",
    action?: string
  ): Record<string, unknown> | null {
    const nowMs = Date.now();
    const telemetry: Record<string, unknown> = {};

    const keyboard = this.buildKeyboardTelemetryBlock();
    if (keyboard) telemetry.keyboard = keyboard;

    const mouse = this.buildMouseTelemetryBlock();
    if (mouse) telemetry.mouse = mouse;

    if (this.deviceTelemetry.enabled && this.lastDeviceTelemetry) {
      telemetry.device = this.lastDeviceTelemetry;
    }

    const network = this.buildNetworkTelemetryBlock();
    if (network) telemetry.network = network;

    if (Object.keys(telemetry).length === 0) {
      telemetry.device = this.lastDeviceTelemetry || undefined;
    }

    const identity: Record<string, unknown> = {
      device_id: this.deviceId,
      session_id: this.sessionId,
      session_pulse: this.pulseId
    };
    if (
      this.identityUser?.user_id !== undefined ||
      this.identityUser?.user_uuid ||
      this.identityUser?.user_handle ||
      this.identityUser?.user_id_hash ||
      this.identityUser?.user_handle_hash
    ) {
      identity.user = { ...this.identityUser };
    }

    const uaData = (navigator as Navigator & { userAgentData?: any }).userAgentData;

    const payload: Record<string, unknown> = {
      schema_version: "kbio.telemetry.v1",
      payload_id: createUuid(),
      app_id: this.config.appId || this.config.workspaceCode || "kbio-app",
      sdk: {
        name: "kbio-web",
        version: VERSION,
        instance_id: this.sdkInstanceId
      },
      created_at: new Date().toISOString(),
      mode,
      collection_window: {
        start_ms: this.collectionStartMs,
        end_ms: nowMs
      },
      identity,
      context: {
        page: {
          url: location.href,
          title: document.title || undefined,
          referrer: document.referrer || undefined,
          loaded_at: Math.floor(performance.timeOrigin || nowMs)
        },
        user_agent: navigator.userAgent,
        locale: navigator.language,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        timezone_offset_minutes: new Date().getTimezoneOffset(),
        user_agent_data: uaData
          ? {
              brands: uaData.brands,
              mobile: uaData.mobile,
              platform: uaData.platform
            }
          : undefined
      },
      privacy: {
        consent_state: this.privacy.consentGranted ? "granted" : "denied",
        collection_tier: this.privacy.collectionTier,
        suppression: {
          keyboard_suppressed_events: this.keyboardSuppression.total,
          mouse_suppressed_events: this.mouseSuppression.total
        }
      },
      capabilities: this.collectCapabilities(),
      telemetry
    };

    const usernameSelectors = this.collectUsernameSelectorMatches();
    if (usernameSelectors.length) {
      (payload.context as Record<string, unknown>).identity_fields = {
        username_selectors: usernameSelectors
      };
    }

    if (mode === "single_event") {
      payload.action = action || "unspecified_action";
      payload.action_timestamp_ms = nowMs;
    }

    let resolvedUserId: number | null = null;
    if (this.identityUser?.user_id !== undefined && this.identityUser?.user_id !== null) {
      const parsed = Number(this.identityUser.user_id);
      if (Number.isFinite(parsed) && parsed > 0) {
        resolvedUserId = parsed;
      }
    }

    const envelope: Record<string, unknown> = {
      org_id: this.orgId ?? this.config.orgId,
      workspace_id: this.workspaceId ?? this.config.workspaceId,
      device_client_id: this.deviceId,
      session_id: this.sessionId,
      session_pulse: this.pulseId,
      mode,
      action: mode === "single_event" ? (action || "unspecified_action") : undefined,
      payload
    };
    if (resolvedUserId !== null) {
      envelope.user_id = resolvedUserId;
    }

    return envelope;
  }

  private collectUsernameSelectorMatches(): Array<Record<string, unknown>> {
    if (!isBrowser()) return [];
    if (!this.usernameSelectors.length) return [];
    const path = location.pathname || "/";

    return this.usernameSelectors
      .filter((entry) => {
        if (!entry.url) return true;
        return matchesPattern(path, entry.url, entry.match);
      })
      .map((entry) => {
        let element: Element | null = null;
        try {
          element = document.querySelector(entry.selector);
        } catch (error) {
          return {
            selector: entry.selector,
            label: entry.label,
            url: entry.url,
            match: entry.match || "prefix",
            present: false,
            error: "invalid_selector"
          };
        }
        if (!(element instanceof HTMLElement)) {
          return {
            selector: entry.selector,
            label: entry.label,
            url: entry.url,
            match: entry.match || "prefix",
            present: false
          };
        }

        const identifier =
          element.getAttribute("data-kbio-field") ||
          element.getAttribute("name") ||
          element.getAttribute("id") ||
          element.getAttribute("aria-label") ||
          element.getAttribute("placeholder") ||
          `${element.tagName}:${(element as HTMLInputElement).type || "unknown"}`;

        const valueMode = this.usernameValueMode;
        const valuePayload: Record<string, unknown> = {};
        if (valueMode !== "none" && isTextInputElement(element) && !isRedactedElement(element)) {
          const rawValue =
            element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement
              ? element.value
              : element.isContentEditable
                ? element.textContent || ""
                : "";
          const trimmed = rawValue.trim();
          if (trimmed && !isPasswordInput(element)) {
            const capped = trimmed.slice(0, 256);
            valuePayload.value_length = trimmed.length;
            valuePayload.value_truncated = trimmed.length > capped.length;
            if (valueMode === "raw") {
              valuePayload.value = capped;
              this.lastUsernameValue = capped;
            }
            if (valueMode === "hash") {
              valuePayload.value_hash = hashTextFast(capped);
            }
          }
        }

        return {
          selector: entry.selector,
          label: entry.label,
          url: entry.url,
          match: entry.match || "prefix",
          present: true,
          field_kind: isTextInputElement(element) ? resolveFieldKind(element) : "other",
          input_type:
            element instanceof HTMLInputElement
              ? element.type || "text"
              : element instanceof HTMLTextAreaElement
                ? "textarea"
                : element.isContentEditable
                  ? "contenteditable"
                  : "other",
          field_id_hash: hashTextFast(identifier),
          autocomplete_present: hasAutocomplete(element),
          masked_input: isPasswordInput(element),
          ...valuePayload
        };
      });
  }

  private hasUserIdentity(): boolean {
    return Boolean(
      this.identityUser?.user_id !== undefined ||
        this.identityUser?.user_uuid ||
        this.identityUser?.user_handle ||
        this.identityUser?.user_id_hash ||
        this.identityUser?.user_handle_hash
    );
  }

  private hasUsernameIdentity(): boolean {
    if (this.usernameValueMode === "none") return false;
    if (this.usernameValueMode === "raw" && this.lastUsernameValue) return true;
    const matches = this.collectUsernameSelectorMatches();
    return matches.some(
      (entry) =>
        typeof (entry as Record<string, unknown>).value === "string" ||
        typeof (entry as Record<string, unknown>).value_hash === "string"
    );
  }

  private resolveUsernameValue(): string | null {
    if (this.usernameValueMode !== "raw") return null;
    const matches = this.collectUsernameSelectorMatches();
    for (const entry of matches) {
      const value = (entry as Record<string, unknown>).value;
      if (typeof value === "string" && value.trim()) {
        const trimmed = value.trim();
        this.lastUsernameValue = trimmed;
        return trimmed;
      }
    }
    return this.lastUsernameValue;
  }

  private getKeyboardEventCountForTransmission(): number {
    return this.keyboardBuffer.length + this.keyboardSuppression.password;
  }

  private buildKeyboardTelemetryBlock(): Record<string, unknown> | null {
    if (!this.keyboardBuffer.length) return null;

    const tier = this.privacy.collectionTier;
    const telemetry: Record<string, unknown> = {
      batch_id: this.keyboardBatchId,
      events: this.keyboardBuffer,
      suppression: {
        keyboard_suppressed_events: this.keyboardSuppression.total,
        consent: this.keyboardSuppression.consent,
        redacted: this.keyboardSuppression.redacted,
        password: this.keyboardSuppression.password,
        route: this.keyboardSuppression.route
      },
      integrity: {
        dropped_counts: {
          keyboard: this.keyboardDropped
        }
      }
    };

    if (this.keyboardTelemetry.captureTiming) {
      telemetry.timing = this.keyboardTiming;
    }

    if (this.keyboardTelemetry.captureFieldContext) {
      const fieldContext =
        this.keyboardCurrentField && this.keyboardCurrentField.element
          ? this.buildFieldContextSnapshot(this.keyboardCurrentField)
          : null;
      const contexts = [...this.keyboardFieldContexts];
      if (fieldContext) contexts.push(fieldContext);
      if (contexts.length) {
        telemetry.field_context = contexts;
      }
    }

    if (this.keyboardTelemetry.captureSensors && tier === "extended") {
      telemetry.sensors = this.keyboardSensors;
    }

    return telemetry;
  }

  private buildMouseTelemetryBlock(): Record<string, unknown> | null {
    if (!this.mouseBuffer.length) return null;
    return {
      batch_id: this.mouseBatchId,
      gestures: this.mouseBuffer,
      batch_aggregates: this.buildMouseBatchAggregates(this.mouseBuffer),
      suppression: {
        mouse_suppressed_events: this.mouseSuppression.total,
        consent: this.mouseSuppression.consent,
        redacted: this.mouseSuppression.redacted,
        route: this.mouseSuppression.route
      },
      integrity: {
        dropped_counts: {
          mouse: this.mouseDropped
        }
      }
    };
  }

  private buildMouseBatchAggregates(gestures: MouseGestureTuple[]): Record<string, number> {
    if (!gestures.length) {
      return { gesture_count: 0, click_count: 0, gestures_per_second: 0 };
    }
    const durations = gestures.map((tuple) => tuple[1]);
    const avgVelocities = gestures.map((tuple) => tuple[4]);
    const clickCount = gestures.filter((tuple) => tuple[11] !== 0).length;
    const start = Math.min(...gestures.map((tuple) => tuple[0]));
    const end = Math.max(...gestures.map((tuple) => tuple[0] + tuple[1]));
    const windowMs = Math.max(1, end - start);
    const gesturesPerSecond = round2(gestures.length / (windowMs / 1000));
    return {
      gesture_count: gestures.length,
      click_count: clickCount,
      duration_ms_p50: percentile(durations, 0.5),
      duration_ms_p90: percentile(durations, 0.9),
      velocity_p50: percentile(avgVelocities, 0.5),
      velocity_p90: percentile(avgVelocities, 0.9),
      gestures_per_second: gesturesPerSecond
    };
  }

  private buildNetworkTelemetryBlock(): Record<string, unknown> | null {
    if (!this.networkTelemetry.enabled) return null;
    const network = this.collectNetworkTelemetry();
    if (!network) return null;
    const payload = network.payload as { telemetry?: { network?: Record<string, unknown> } };
    return payload.telemetry?.network || null;
  }

  private resetBehavioralBuffers(): void {
    this.keyboardBuffer = [];
    this.keyboardTiming = [];
    this.keyboardFieldContexts = [];
    this.keyboardPasteDetected = false;
    this.keyboardDropped = 0;
    this.keyboardSuppression = { total: 0, consent: 0, redacted: 0, password: 0, route: 0 };
    this.keyboardPending.clear();
    this.keyboardCurrentField = null;
    this.keyboardOriginTs = null;
    this.keyboardBatchId = createId("kb_k");
    this.mouseBuffer = [];
    this.mouseDropped = 0;
    this.mouseSuppression = { total: 0, consent: 0, redacted: 0, route: 0 };
    this.mouseCurrentGesture = null;
    this.mouseBatchId = createId("kb_m");
    this.collectionStartMs = Date.now();
  }

  private async collectLocationTelemetry(prompt: boolean): Promise<Record<string, unknown> | null> {
    if (!isBrowser()) return null;

    const permissionState = await this.resolveGeolocationPermissionState();
    const canPrompt = prompt && permissionState !== "denied";
    const shouldRequest = permissionState === "granted" || canPrompt;
    const timeoutMs = this.locationTelemetry.timeoutMs || DEFAULT_LOCATION_TELEMETRY.timeoutMs;

    let locationExtracted: Record<string, unknown>;

    if (!navigator.geolocation) {
      locationExtracted = {
        status: "unavailable",
        permission_state: permissionState
      };
    } else if (!shouldRequest) {
      const detail =
        permissionState === "prompt"
          ? "permission_required"
          : permissionState === "denied"
          ? "permission_denied"
          : "unavailable";
      locationExtracted = {
        status: "no_permission",
        permission_state: permissionState,
        detail
      };
    } else {
      try {
        const position = await withTimeout(
          new Promise<GeolocationPosition>((resolve, reject) => {
            navigator.geolocation.getCurrentPosition(resolve, reject, {
              enableHighAccuracy: false,
              maximumAge: 0,
              timeout: timeoutMs
            });
          }),
          timeoutMs + 100
        );
        locationExtracted = {
          status: "ok",
          permission_state: permissionState,
          coords: {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            accuracy: position.coords.accuracy,
            altitude: position.coords.altitude,
            altitude_accuracy: position.coords.altitudeAccuracy,
            heading: position.coords.heading,
            speed: position.coords.speed
          },
          timestamp: position.timestamp
        };
      } catch (error) {
        const geoError = error as GeolocationPositionError | Error;
        const code = "code" in geoError ? geoError.code : undefined;
        const status =
          code === 1
            ? "no_permission"
            : code === 2
            ? "unavailable"
            : code === 3
            ? "timeout"
            : "error";
        locationExtracted = {
          status,
          permission_state: permissionState
        };
      }
    }

    return {
      telemetry: {
        location: {
          location_id: createId("loc"),
          captured_at: new Date().toISOString(),
          location_extracted: locationExtracted,
          location_ip: {
            source: "server",
            lookup_status: "pending"
          }
        }
      }
    };
  }

  private async resolveGeolocationPermissionState(): Promise<string> {
    if (!navigator.permissions?.query) return "unavailable";
    try {
      const status = await navigator.permissions.query({ name: "geolocation" } as PermissionDescriptor);
      return status.state;
    } catch (error) {
      return "unavailable";
    }
  }

  private async collectDeviceTelemetry(): Promise<{
    fingerprintId: string;
    payload: DeviceTelemetrySnapshot;
  } | null> {
    if (!isBrowser()) return null;

    const missingSignals: MissingSignal[] = [];
    const signals: Record<string, unknown> = {};
    const probeTimings: Record<string, number> = {};
    const tier = this.privacy.collectionTier;
    const fingerprintId = createId("fp_dev");
    const start = nowMs();
    const totalBudgetMs = this.resolveTotalBudgetMs();

    signals.screen = this.collectScreenSignals();
    signals.navigator = this.collectNavigatorSignals();
    signals.timezone = this.collectTimezoneSignals();
    const capabilities = this.collectCapabilities();
    signals.capabilities = capabilities;
    if (!capabilities.graphics.webgl2) {
      this.recordMissingSignal("webgl2", "UNAVAILABLE_OR_BLOCKED", missingSignals);
    }

    const softwareSignals = await this.collectSoftwareSignals();
    signals.software = softwareSignals;

    const hardwareSignals = await this.collectHardwareSignals();
    signals.hardware = hardwareSignals;

    const captureMode = this.deviceTelemetry.captureMode || DEFAULT_DEVICE_TELEMETRY.captureMode;
    const summaries: Record<string, string> = {};
    const raw: Record<string, unknown> = {};
    signals.capture_mode = captureMode;

    if (tier === "minimal") {
      this.recordMissingSignal("canvas", "DISABLED_BY_TIER", missingSignals);
      this.recordMissingSignal("webgl", "DISABLED_BY_TIER", missingSignals);
      this.recordMissingSignal("audio", "DISABLED_BY_TIER", missingSignals);
    } else {
      const probeTimeout = this.resolveProbeTimeoutMs();

      if (!capabilities.graphics.canvas) {
        this.recordMissingSignal("canvas", "UNAVAILABLE_OR_BLOCKED", missingSignals);
      } else if (!this.hasBudget(start, totalBudgetMs)) {
        this.recordMissingSignal("canvas", "TIMEOUT", missingSignals);
      } else {
        const canvasProbe = await this.runTimedProbe("canvas", probeTimeout, () =>
          this.buildCanvasSignal(captureMode === "hash")
        );
        if (canvasProbe.value) {
          if (captureMode === "raw") {
            raw.canvas = canvasProbe.value.raw;
          } else {
            if (canvasProbe.value.hash) {
              summaries.canvas_hash = canvasProbe.value.hash;
            }
          }
          probeTimings.canvas = canvasProbe.elapsedMs;
        } else {
          this.recordMissingSignal("canvas", canvasProbe.reason || "ERROR", missingSignals);
        }
      }

      if (!capabilities.graphics.webgl) {
        this.recordMissingSignal("webgl", "UNAVAILABLE_OR_BLOCKED", missingSignals);
      } else if (!this.hasBudget(start, totalBudgetMs)) {
        this.recordMissingSignal("webgl", "TIMEOUT", missingSignals);
      } else {
        const webglProbe = await this.runTimedProbe("webgl", probeTimeout, () =>
          this.buildWebglSignal(captureMode === "hash")
        );
        if (webglProbe.value) {
          if (captureMode === "raw") {
            raw.webgl = webglProbe.value.raw;
          } else {
            if (webglProbe.value.hash) {
              summaries.webgl_hash = webglProbe.value.hash;
            }
          }
          signals.webgl = webglProbe.value.info;
          probeTimings.webgl = webglProbe.elapsedMs;
        } else {
          this.recordMissingSignal("webgl", webglProbe.reason || "ERROR", missingSignals);
        }
      }

      if (!capabilities.audio.web_audio) {
        this.recordMissingSignal("audio", "UNAVAILABLE_OR_BLOCKED", missingSignals);
      } else if (!this.hasBudget(start, totalBudgetMs)) {
        this.recordMissingSignal("audio", "TIMEOUT", missingSignals);
      } else {
        const audioProbe = await this.runTimedProbe("audio", probeTimeout, () =>
          this.buildAudioSignal(captureMode === "hash")
        );
        if (audioProbe.value) {
          if (captureMode === "raw") {
            raw.audio = audioProbe.value.raw;
          } else {
            if (audioProbe.value.hash) {
              summaries.audio_hash = audioProbe.value.hash;
            }
          }
          probeTimings.audio = audioProbe.elapsedMs;
        } else {
          this.recordMissingSignal("audio", audioProbe.reason || "ERROR", missingSignals);
        }
      }
    }

    if (tier === "extended") {
      if (!this.hasBudget(start, totalBudgetMs)) {
        this.recordMissingSignal("extended", "TIMEOUT", missingSignals);
      } else {
        const extended = await this.runTimedProbe("extended", this.resolveProbeTimeoutMs(), () =>
          this.collectExtendedSignals()
        );
        if (extended.value) {
          signals.extended = extended.value;
          probeTimings.extended = extended.elapsedMs;
        } else {
          this.recordMissingSignal("extended", extended.reason || "ERROR", missingSignals);
        }
      }
    }

    if (Object.keys(summaries).length > 0) {
      signals.summaries = summaries;
    }
    if (Object.keys(raw).length > 0) {
      signals.raw = raw;
    }
    if (Object.keys(probeTimings).length > 0) {
      signals.probe_timings_ms = probeTimings;
    }

    const snapshot: DeviceTelemetrySnapshot = {
      telemetry: {
        device: {
          fingerprint_id: fingerprintId,
          signals,
          missing_signals: missingSignals
        }
      }
    };

    const cappedSnapshot = this.enforceByteBudget(snapshot, missingSignals);

    return {
      fingerprintId,
      payload: cappedSnapshot
    };
  }

  private resolveProbeTimeoutMs(): number {
    if (this.privacy.collectionTier === "extended") {
      return this.deviceTelemetry.extendedProbeTimeoutMs || DEFAULT_DEVICE_TELEMETRY.extendedProbeTimeoutMs;
    }
    return this.deviceTelemetry.standardProbeTimeoutMs || DEFAULT_DEVICE_TELEMETRY.standardProbeTimeoutMs;
  }

  private resolveTotalBudgetMs(): number {
    if (typeof this.config.deviceTelemetry?.totalBudgetMs === "number") {
      return this.config.deviceTelemetry.totalBudgetMs;
    }
    if (this.privacy.collectionTier === "extended") return 40;
    return DEFAULT_DEVICE_TELEMETRY.totalBudgetMs;
  }

  private resolvePayloadBudgetBytes(): number {
    if (typeof this.config.deviceTelemetry?.maxPayloadBytes === "number") {
      return this.config.deviceTelemetry.maxPayloadBytes;
    }
    if (this.privacy.collectionTier === "extended") return 200 * 1024;
    return DEFAULT_DEVICE_TELEMETRY.maxPayloadBytes;
  }

  private hasBudget(start: number, totalBudgetMs: number): boolean {
    return nowMs() - start <= totalBudgetMs;
  }

  private collectScreenSignals(): Record<string, unknown> {
    return {
      width: window.screen.width,
      height: window.screen.height,
      avail_width: window.screen.availWidth,
      avail_height: window.screen.availHeight,
      color_depth: window.screen.colorDepth,
      pixel_ratio: window.devicePixelRatio || 1,
      viewport: {
        width: window.innerWidth,
        height: window.innerHeight
      }
    };
  }

  private collectNavigatorSignals(): Record<string, unknown> {
    const nav = navigator;
    return {
      user_agent: nav.userAgent,
      language: nav.language,
      languages_count: nav.languages ? nav.languages.length : 0,
      platform: nav.platform || undefined,
      hardware_concurrency: nav.hardwareConcurrency || undefined,
      device_memory_gb: (nav as Navigator & { deviceMemory?: number }).deviceMemory,
      max_touch_points: nav.maxTouchPoints
    };
  }

  private collectTimezoneSignals(): Record<string, unknown> {
    return {
      iana: Intl.DateTimeFormat().resolvedOptions().timeZone,
      offset_minutes: new Date().getTimezoneOffset()
    };
  }

  private collectCapabilities(): {
    storage: Record<string, boolean | string | undefined>;
    graphics: Record<string, boolean>;
    audio: Record<string, boolean>;
    input: Record<string, boolean>;
    performance: Record<string, boolean>;
  } {
    const canvasAvailable = supportsCanvas();
    const webglAvailable = supportsWebgl();
    const webgl2Available = supportsWebgl2();
    const hasPerformance = typeof performance !== "undefined";
    return {
      storage: {
        local_storage: supportsLocalStorage(),
        indexed_db: typeof indexedDB !== "undefined",
        cookies: navigator.cookieEnabled ?? false,
        service_worker: "serviceWorker" in navigator,
        local_storage_reason: this.storageReasons.local_storage,
        indexed_db_reason: this.storageReasons.indexed_db,
        cookies_reason: this.storageReasons.cookies
      },
      graphics: {
        canvas: canvasAvailable,
        webgl: webglAvailable,
        webgl2: webgl2Available
      },
      audio: {
        web_audio: "AudioContext" in window || "webkitAudioContext" in window
      },
      input: {
        pointer: "PointerEvent" in window,
        touch: "ontouchstart" in window,
        keyboard: "KeyboardEvent" in window
      },
      performance: {
        resource_timing: hasPerformance && "getEntriesByType" in performance,
        long_tasks:
          typeof PerformanceObserver !== "undefined" &&
          typeof window !== "undefined" &&
          "PerformanceLongTaskTiming" in window
      }
    };
  }

  private async collectExtendedSignals(): Promise<Record<string, unknown>> {
    const extendedSignals: Record<string, unknown> = {};
    if ("mediaDevices" in navigator && navigator.mediaDevices?.enumerateDevices) {
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        extendedSignals.media_devices_count = devices.length;
      } catch (error) {
        extendedSignals.media_devices_count = null;
      }
    }

    const start = nowMs();
    let ticks = 0;
    while (nowMs() - start < 4) {
      ticks += 1;
    }
    extendedSignals.cpu_timing_ticks = ticks;
    return extendedSignals;
  }

  private async collectSoftwareSignals(): Promise<Record<string, unknown>> {
    const intl = Intl.DateTimeFormat().resolvedOptions();
    const intlAny = intl as Intl.ResolvedDateTimeFormatOptions & {
      hourCycle?: string;
      timeZoneName?: string;
      numberingSystem?: string;
    };
    const signals: Record<string, unknown> = {
      user_agent: navigator.userAgent,
      platform: navigator.platform || undefined,
      language: navigator.language,
      languages: navigator.languages || [],
      do_not_track: navigator.doNotTrack || undefined,
      cookie_enabled: navigator.cookieEnabled ?? false,
      webdriver: (navigator as Navigator & { webdriver?: boolean }).webdriver ?? false,
      timezone: intl.timeZone,
      locale: intl.locale,
      intl: {
        calendar: intlAny.calendar,
        numbering_system: intlAny.numberingSystem,
        hour_cycle: intlAny.hourCycle,
        time_zone_name: intlAny.timeZoneName
      },
      plugins_length: navigator.plugins?.length ?? 0,
      mime_types_length: navigator.mimeTypes?.length ?? 0,
      pdf_viewer_enabled: (navigator as Navigator & { pdfViewerEnabled?: boolean }).pdfViewerEnabled,
      features: {
        webassembly: typeof WebAssembly !== "undefined",
        shared_array_buffer: typeof SharedArrayBuffer !== "undefined",
        cross_origin_isolated: typeof crossOriginIsolated !== "undefined" ? crossOriginIsolated : false
      }
    };

    if (this.deviceTelemetry.includeUserAgentData) {
      const uaData = await this.collectUserAgentData();
      if (uaData) signals.user_agent_data = uaData;
    }

    return signals;
  }

  private async collectHardwareSignals(): Promise<Record<string, unknown>> {
    const signals: Record<string, unknown> = {
      cpu: {
        hardware_concurrency: navigator.hardwareConcurrency || undefined
      },
      memory: {
        device_memory_gb: (navigator as Navigator & { deviceMemory?: number }).deviceMemory,
        js_heap_limit: this.deviceTelemetry.includePerformanceMemory
          ? this.collectPerformanceMemory()
          : undefined
      },
      display: {
        screen: {
          width: window.screen.width,
          height: window.screen.height,
          color_depth: window.screen.colorDepth,
          pixel_depth: window.screen.pixelDepth,
          pixel_ratio: window.devicePixelRatio || 1,
          orientation_type: window.screen.orientation?.type,
          orientation_angle: window.screen.orientation?.angle
        }
      }
    };

    if (this.deviceTelemetry.includeDisplayPrefs) {
      signals.display_preferences = this.collectDisplayPreferences();
    }

    if (this.deviceTelemetry.includeNetworkInfo) {
      signals.network = this.collectNetworkInfo();
    }

    if (this.deviceTelemetry.includeStorageEstimate) {
      const storageEstimate = await this.collectStorageEstimate();
      if (storageEstimate) signals.storage = storageEstimate;
    }

    const battery = await this.collectBatteryInfo();
    if (battery) signals.battery = battery;

    const peripheral = await this.collectPeripheralSignals();
    if (peripheral) signals.peripherals = peripheral;

    return signals;
  }

  private async collectBatteryInfo(): Promise<Record<string, unknown> | null> {
    const nav = navigator as Navigator & { getBattery?: () => Promise<any> };
    if (!nav.getBattery) {
      return {
        present: false,
        status: "unsupported"
      };
    }
    try {
      const battery = await nav.getBattery();
      const level =
        typeof battery.level === "number" && !Number.isNaN(battery.level)
          ? battery.level
          : undefined;
      return {
        present: true,
        charging: battery.charging,
        level,
        level_percent: level !== undefined ? Math.round(level * 100) : undefined,
        charging_time: battery.chargingTime,
        discharging_time: battery.dischargingTime
      };
    } catch (error) {
      return {
        present: false,
        status: "error"
      };
    }
  }

  private async collectUserAgentData(): Promise<Record<string, unknown> | null> {
    const uaData = (navigator as Navigator & { userAgentData?: any }).userAgentData;
    if (!uaData) return null;
    const base = {
      brands: uaData.brands,
      mobile: uaData.mobile
    };
    if (!uaData.getHighEntropyValues) return base;

    try {
      const values = await uaData.getHighEntropyValues([
        "platform",
        "platformVersion",
        "architecture",
        "model",
        "uaFullVersion",
        "bitness",
        "fullVersionList"
      ]);
      return {
        ...base,
        ...values
      };
    } catch (error) {
      return base;
    }
  }

  private collectPerformanceMemory(): Record<string, unknown> | null {
    const perf = performance as Performance & {
      memory?: {
        jsHeapSizeLimit?: number;
        totalJSHeapSize?: number;
        usedJSHeapSize?: number;
      };
    };
    if (!perf.memory) return null;
    return {
      js_heap_size_limit: perf.memory.jsHeapSizeLimit,
      total_js_heap_size: perf.memory.totalJSHeapSize,
      used_js_heap_size: perf.memory.usedJSHeapSize
    };
  }

  private collectDisplayPreferences(): Record<string, unknown> {
    return {
      prefers_dark: window.matchMedia?.("(prefers-color-scheme: dark)")?.matches ?? false,
      prefers_light: window.matchMedia?.("(prefers-color-scheme: light)")?.matches ?? false,
      prefers_reduced_motion: window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false,
      prefers_contrast_more: window.matchMedia?.("(prefers-contrast: more)")?.matches ?? false,
      prefers_contrast_less: window.matchMedia?.("(prefers-contrast: less)")?.matches ?? false,
      forced_colors: window.matchMedia?.("(forced-colors: active)")?.matches ?? false,
      color_gamut: this.detectColorGamut(),
      hdr_support: window.matchMedia?.("(dynamic-range: high)")?.matches ?? false
    };
  }

  private detectColorGamut(): string {
    if (window.matchMedia?.("(color-gamut: rec2020)")?.matches) return "rec2020";
    if (window.matchMedia?.("(color-gamut: p3)")?.matches) return "p3";
    if (window.matchMedia?.("(color-gamut: srgb)")?.matches) return "srgb";
    return "unknown";
  }

  private collectNetworkInfo(): Record<string, unknown> | null {
    const connection = (navigator as Navigator & {
      connection?: {
        effectiveType?: string;
        downlink?: number;
        rtt?: number;
        saveData?: boolean;
      };
    }).connection;
    if (!connection) return null;
    return {
      effective_type: connection.effectiveType,
      downlink: connection.downlink,
      rtt: connection.rtt,
      save_data: connection.saveData
    };
  }

  private async collectStorageEstimate(): Promise<Record<string, unknown> | null> {
    if (!navigator.storage?.estimate) return null;
    try {
      const estimate = await navigator.storage.estimate();
      return {
        quota: estimate.quota,
        usage: estimate.usage
      };
    } catch (error) {
      return null;
    }
  }

  private async collectPeripheralSignals(): Promise<Record<string, unknown> | null> {
    const mode = this.deviceTelemetry.peripheralProbeMode || DEFAULT_DEVICE_TELEMETRY.peripheralProbeMode;
    if (mode === "none") return null;

    const peripherals: Record<string, unknown> = {
      bluetooth_api: "bluetooth" in navigator,
      usb_api: "usb" in navigator,
      hid_api: "hid" in navigator,
      serial_api: "serial" in navigator,
      gamepad_api: "getGamepads" in navigator
    };

    peripherals.permissions = await this.collectPermissionStates([
      "camera",
      "microphone",
      "geolocation",
      "notifications"
    ]);

    if (navigator.mediaDevices?.enumerateDevices) {
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const counts = devices.reduce(
          (acc, device) => {
            acc[device.kind] = (acc[device.kind] || 0) + 1;
            return acc;
          },
          {} as Record<string, number>
        );
        peripherals.media_devices_count = counts;

        if (mode === "ids") {
          peripherals.media_devices = devices.map((device) => ({
            kind: device.kind,
            device_id: device.deviceId,
            group_id: device.groupId,
            label: device.label || undefined
          }));
        } else {
          peripherals.media_devices_labels_visible = devices.some((device) => !!device.label);
        }
      } catch (error) {
        peripherals.media_devices_error = "unavailable";
      }
    }

    if ("getGamepads" in navigator) {
      try {
        const pads = navigator.getGamepads?.() || [];
        peripherals.gamepads_count = pads.filter(Boolean).length;
      } catch (error) {
        peripherals.gamepads_count = 0;
      }
    }

    return peripherals;
  }

  private async collectPermissionStates(
    names: Array<"camera" | "microphone" | "geolocation" | "notifications">
  ): Promise<Record<string, string>> {
    const states: Record<string, string> = {};
    if (!navigator.permissions?.query) return states;
    for (const name of names) {
      try {
        const status = await navigator.permissions.query({ name } as PermissionDescriptor);
        states[name] = status.state;
      } catch (error) {
        states[name] = "unavailable";
      }
    }
    return states;
  }

  private enforceByteBudget(
    snapshot: DeviceTelemetrySnapshot,
    missingSignals: MissingSignal[]
  ): DeviceTelemetrySnapshot {
    const maxBytes = this.resolvePayloadBudgetBytes();
    let size = estimateJsonBytes(snapshot);
    this.diagnostics.device.byteSizeEstimate = size;
    if (size <= maxBytes) return snapshot;

    const signals = snapshot.telemetry.device.signals as Record<string, unknown>;

    if (signals.raw) {
      delete signals.raw;
      this.recordMissingSignal("raw", "BUDGET_EXCEEDED", missingSignals);
    }
    size = estimateJsonBytes(snapshot);
    if (size <= maxBytes) return snapshot;

    if (signals.summaries) {
      delete signals.summaries;
      this.recordMissingSignal("summaries", "BUDGET_EXCEEDED", missingSignals);
    }
    if (signals.probe_timings_ms) {
      delete signals.probe_timings_ms;
    }
    size = estimateJsonBytes(snapshot);
    if (size <= maxBytes) return snapshot;

    if (signals.webgl) {
      delete signals.webgl;
      this.recordMissingSignal("webgl", "BUDGET_EXCEEDED", missingSignals);
    }
    size = estimateJsonBytes(snapshot);
    if (size <= maxBytes) return snapshot;

    if (signals.capabilities) {
      delete signals.capabilities;
      this.recordMissingSignal("capabilities", "BUDGET_EXCEEDED", missingSignals);
    }
    size = estimateJsonBytes(snapshot);
    if (size <= maxBytes) return snapshot;

    const navigatorSignals = signals.navigator as Record<string, unknown> | undefined;
    if (navigatorSignals && typeof navigatorSignals.user_agent === "string") {
      navigatorSignals.user_agent = navigatorSignals.user_agent.slice(0, 80);
    }
    this.diagnostics.device.byteSizeEstimate = estimateJsonBytes(snapshot);
    return snapshot;
  }

  private recordMissingSignal(
    name: string,
    reason: MissingSignalReason,
    target: MissingSignal[] = []
  ): void {
    target.push({ name, reason });
    const counts = this.diagnostics.device.missingSignals;
    counts[reason] = (counts[reason] || 0) + 1;
  }

  private async runTimedProbe<T>(
    name: string,
    timeoutMs: number,
    fn: () => Promise<T>
  ): Promise<{ value?: T; elapsedMs: number; reason?: MissingSignalReason }> {
    this.diagnostics.device.probesAttempted += 1;
    const start = nowMs();
    try {
      const value = await withTimeout(fn(), timeoutMs);
      this.diagnostics.device.probesSucceeded += 1;
      return { value, elapsedMs: nowMs() - start };
    } catch (error) {
      const reason = error instanceof TimeoutError ? "TIMEOUT" : "ERROR";
      if (reason === "TIMEOUT") this.diagnostics.device.probesTimedOut += 1;
      return { elapsedMs: nowMs() - start, reason };
    } finally {
      this.debugLog(`probe:${name}`, { ms: nowMs() - start });
    }
  }

  private async buildCanvasSignal(includeHash: boolean): Promise<{
    raw: {
      width: number;
      height: number;
      format: "rgba4";
      pixels?: number[];
      pixels_sample?: number[];
      stats: PixelStats;
      anomaly: PixelAnomaly;
      imperfections: PixelImperfections;
    };
    hash?: string;
  }> {
    const canvas = document.createElement("canvas");
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canvas_unavailable");
    ctx.textBaseline = "top";
    ctx.fillStyle = "#f60";
    ctx.fillRect(0, 0, 64, 64);
    ctx.fillStyle = "#069";
    ctx.fillRect(10, 10, 30, 30);
    ctx.fillStyle = "#fff";
    ctx.font = "12px Arial";
    ctx.fillText("kbio", 4, 4);
    const imageData = ctx.getImageData(0, 0, 64, 64).data;
    const downsampled = downsampleAndQuantize(imageData, 64, 64, 16, 16);
    const stats = summarizePixels(downsampled.pixels);
    const anomaly = detectPixelAnomaly(stats);
    const imperfections = detectPixelImperfections(
      downsampled.pixels,
      downsampled.width,
      downsampled.height
    );
    const rawPixelMode = this.deviceTelemetry.rawPixelMode || DEFAULT_DEVICE_TELEMETRY.rawPixelMode;
    const pixelPayload =
      rawPixelMode === "grid"
        ? { pixels: downsampled.pixels }
        : rawPixelMode === "hotspots"
        ? { pixels_sample: downsampled.pixels.slice(0, 32) }
        : {};

    return {
      raw: {
        width: downsampled.width,
        height: downsampled.height,
        format: "rgba4",
        ...pixelPayload,
        stats,
        anomaly,
        imperfections
      },
      hash: includeHash ? await hashBuffer(imageData.buffer) : undefined
    };
  }

  private async buildWebglSignal(includeHash: boolean): Promise<{
    raw: {
      width: number;
      height: number;
      format: "rgba4";
      pixels?: number[];
      pixels_sample?: number[];
      stats: PixelStats;
      anomaly: PixelAnomaly;
      imperfections: PixelImperfections;
    };
    info: Record<string, unknown>;
    hash?: string;
  }> {
    const canvas = document.createElement("canvas");
    canvas.width = 32;
    canvas.height = 32;
    const gl =
      (canvas.getContext("webgl2") as WebGL2RenderingContext | null) ||
      (canvas.getContext("webgl") as WebGLRenderingContext | null);
    if (!gl) throw new Error("webgl_unavailable");

    const info: Record<string, unknown> = {
      version: gl.getParameter(gl.VERSION),
      vendor: gl.getParameter(gl.VENDOR),
      renderer: gl.getParameter(gl.RENDERER),
      shading_language_version: gl.getParameter(gl.SHADING_LANGUAGE_VERSION),
      is_webgl2: typeof WebGL2RenderingContext !== "undefined" && gl instanceof WebGL2RenderingContext
    };

    if (this.deviceTelemetry.includeWebglDetails) {
      info.max_texture_size = gl.getParameter(gl.MAX_TEXTURE_SIZE);
      info.max_renderbuffer_size = gl.getParameter(gl.MAX_RENDERBUFFER_SIZE);
      info.max_viewport_dims = gl.getParameter(gl.MAX_VIEWPORT_DIMS);
      info.max_vertex_attribs = gl.getParameter(gl.MAX_VERTEX_ATTRIBS);
      info.max_varying_vectors = gl.getParameter(gl.MAX_VARYING_VECTORS);
      const debugInfo = gl.getExtension("WEBGL_debug_renderer_info");
      if (debugInfo) {
        info.unmasked_vendor = gl.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL);
        info.unmasked_renderer = gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL);
      }
    }

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    const vertices = new Float32Array([-0.7, -0.7, 0.7, -0.7, 0.0, 0.7]);
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);

    const program = gl.createProgram();
    if (!program) throw new Error("webgl_program");
    const vertexShader = gl.createShader(gl.VERTEX_SHADER);
    const fragmentShader = gl.createShader(gl.FRAGMENT_SHADER);
    if (!vertexShader || !fragmentShader) throw new Error("webgl_shader");

    gl.shaderSource(
      vertexShader,
      "attribute vec2 position; void main() { gl_Position = vec4(position, 0.0, 1.0); }"
    );
    gl.compileShader(vertexShader);
    gl.shaderSource(
      fragmentShader,
      "void main() { gl_FragColor = vec4(0.2, 0.6, 0.9, 1.0); }"
    );
    gl.compileShader(fragmentShader);
    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);
    gl.useProgram(program);

    const positionLocation = gl.getAttribLocation(program, "position");
    gl.enableVertexAttribArray(positionLocation);
    gl.vertexAttribPointer(positionLocation, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    const pixels = new Uint8Array(32 * 32 * 4);
    gl.readPixels(0, 0, 32, 32, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    const downsampled = downsampleAndQuantize(pixels, 32, 32, 16, 16);
    const stats = summarizePixels(downsampled.pixels);
    const anomaly = detectPixelAnomaly(stats);
    const imperfections = detectPixelImperfections(
      downsampled.pixels,
      downsampled.width,
      downsampled.height
    );
    const rawPixelMode = this.deviceTelemetry.rawPixelMode || DEFAULT_DEVICE_TELEMETRY.rawPixelMode;
    const pixelPayload =
      rawPixelMode === "grid"
        ? { pixels: downsampled.pixels }
        : rawPixelMode === "hotspots"
        ? { pixels_sample: downsampled.pixels.slice(0, 32) }
        : {};

    return {
      hash: includeHash ? await hashBuffer(pixels.buffer) : undefined,
      info,
      raw: {
        width: downsampled.width,
        height: downsampled.height,
        format: "rgba4",
        ...pixelPayload,
        stats,
        anomaly,
        imperfections
      }
    };
  }

  private async buildAudioSignal(includeHash: boolean): Promise<{
    raw: { sample_rate: number; samples: number[] };
    hash?: string;
  }> {
    const OfflineAudio =
      (window as Window & { OfflineAudioContext?: typeof OfflineAudioContext }).OfflineAudioContext ||
      (window as Window & { webkitOfflineAudioContext?: typeof OfflineAudioContext }).webkitOfflineAudioContext;
    if (!OfflineAudio) throw new Error("audio_unavailable");

    const ctx = new OfflineAudio(1, 44100, 44100);
    const oscillator = ctx.createOscillator();
    const compressor = ctx.createDynamicsCompressor();
    oscillator.type = "triangle";
    oscillator.frequency.value = 440;
    oscillator.connect(compressor);
    compressor.connect(ctx.destination);
    oscillator.start(0);
    const rendered = await ctx.startRendering();
    const data = rendered.getChannelData(0);
    const sampleCount = 32;
    const step = Math.max(1, Math.floor(data.length / sampleCount));
    const features: string[] = [];
    const samples: number[] = [];
    for (let i = 0; i < sampleCount; i += 1) {
      const value = data[i * step];
      features.push(value.toFixed(5));
      samples.push(Number(value.toFixed(6)));
    }
    return {
      raw: {
        sample_rate: rendered.sampleRate,
        samples
      },
      hash: includeHash ? await hashString(features.join(",")) : undefined
    };
  }

  private setupAutoCapture(): void {
    if (this.config.capturePageViews) this.capturePageView();
    if (this.config.captureClicks) this.captureClicks();
    if (this.config.captureErrors) this.captureErrors();
    if (this.config.capturePerformance) this.capturePerformance();
  }

  private capturePageView(): void {
    const handler = () => {
      void this.track("page_view", { title: document.title, url: location.href });
    };

    handler();
    window.addEventListener("popstate", handler);
    window.addEventListener("hashchange", handler);

    this.cleanupHandlers.push(() => {
      window.removeEventListener("popstate", handler);
      window.removeEventListener("hashchange", handler);
    });
  }

  private captureClicks(): void {
    const handler = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target) return;

      const element = {
        tag: target.tagName,
        id: target.id || undefined,
        class: target.className || undefined,
        text: safeText(target.textContent),
        href: (target as HTMLAnchorElement).href || undefined
      };

      void this.track("click", { element });
    };

    document.addEventListener("click", handler, { capture: true, passive: true });
    this.cleanupHandlers.push(() => document.removeEventListener("click", handler, { capture: true }));
  }

  private captureErrors(): void {
    const onError = (event: ErrorEvent) => {
      void this.log("error", event.message, {
        filename: event.filename,
        lineno: event.lineno,
        colno: event.colno
      });
    };

    const onRejection = (event: PromiseRejectionEvent) => {
      void this.log("error", "unhandledrejection", {
        reason: String(event.reason)
      });
    };

    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);

    this.cleanupHandlers.push(() => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    });
  }

  private capturePerformance(): void {
    const handler = () => {
      const entries = performance.getEntriesByType("navigation");
      if (!entries.length) return;
      const nav = entries[0] as PerformanceNavigationTiming;
      void this.track("performance", {
        dom_content_loaded: nav.domContentLoadedEventEnd,
        load_event_end: nav.loadEventEnd,
        response_end: nav.responseEnd,
        duration: nav.duration
      }, nav.duration || 0);
    };

    if (document.readyState === "complete") {
      handler();
      return;
    }

    window.addEventListener("load", handler, { once: true });
    this.cleanupHandlers.push(() => window.removeEventListener("load", handler));
  }

  private registerLifecycleFlush(): void {
    const handler = () => {
      if (this.mouseCurrentGesture) {
        this.endGesture(performance.now(), 0);
      }
      void this.flush({ keepalive: true });
    };

    window.addEventListener("pagehide", handler);
    this.cleanupHandlers.push(() => window.removeEventListener("pagehide", handler));
  }

  private startFlushTimer(): void {
    if (this.flushTimer !== null) return;
    const baseInterval = this.config.flushIntervalMs || DEFAULT_CONFIG.flushIntervalMs;
    const keyboardInterval = this.keyboardTelemetry.enabled
      ? this.keyboardTelemetry.flushIntervalMs || DEFAULT_KEYBOARD_TELEMETRY.flushIntervalMs
      : baseInterval;
    const mouseInterval = this.mouseTelemetry.enabled
      ? this.mouseTelemetry.flushIntervalMs || DEFAULT_MOUSE_TELEMETRY.flushIntervalMs
      : baseInterval;
    const interval = Math.min(baseInterval, keyboardInterval, mouseInterval);
    this.flushTimer = window.setInterval(() => {
      void this.flush();
    }, interval);
  }

  private enqueue(item: KBioQueueItem): void {
    this.queue.push(item);
    if (this.queue.length >= (this.config.maxBatchSize || DEFAULT_CONFIG.maxBatchSize)) {
      void this.flush();
    }
  }

  private emit(event: KBioEvent): void {
    this.listeners.forEach((listener) => {
      try {
        listener(event);
      } catch (error) {
        this.debugLog("listener error", error);
      }
    });
  }

  private baseTags(): Record<string, unknown> {
    if (!isBrowser()) return {};
    const user = this.identityUser ? { ...this.identityUser } : undefined;
    return {
      page_url: location.href,
      page_path: location.pathname + location.search + location.hash,
      referrer: document.referrer || undefined,
      title: document.title || undefined,
      user_agent: navigator.userAgent,
      language: navigator.language,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      viewport: `${window.innerWidth}x${window.innerHeight}`,
      screen: `${window.screen.width}x${window.screen.height}`,
      device_id: this.deviceId,
      session_id: this.sessionId,
      pulse_id: this.pulseId,
      user
    };
  }

  private incrementPulse(): void {
    if (this.pulseId >= Number.MAX_SAFE_INTEGER) {
      this.pulseId = 0;
      this.diagnostics.identity.last_error = "pulse_overflow";
    } else {
      this.pulseId += 1;
    }
    try {
      window.sessionStorage.setItem(
        this.config.pulseStorageKey || DEFAULT_CONFIG.pulseStorageKey,
        String(this.pulseId)
      );
    } catch (error) {
      // Ignore storage failures.
    }
  }

  private async getJson<T>(path: string): Promise<T> {
    return this.requestJson<T>(path, { method: "GET" });
  }

  private async postJson<T>(
    path: string,
    payload: Record<string, unknown>,
    keepalive?: boolean
  ): Promise<T> {
    this.debugLog("request", {
      method: "POST",
      path,
      keepalive: Boolean(keepalive),
      payload
    });
    return this.requestJson<T>(path, {
      method: "POST",
      body: JSON.stringify(payload),
      keepalive
    });
  }

  private async requestJson<T>(
    path: string,
    init: RequestInit & { keepalive?: boolean }
  ): Promise<T> {
    const url = joinUrl(this.apiUrl, path);
    const headers: Record<string, string> = {
      "Content-Type": "application/json"
    };

    if (this.config.apiKey) {
      const prefix = this.config.apiKeyPrefix ? `${this.config.apiKeyPrefix} ` : "";
      headers[this.config.apiKeyHeader || DEFAULT_CONFIG.apiKeyHeader] = `${prefix}${this.config.apiKey}`;
    }

    const start = nowMs();
    const response = await fetch(url, {
      ...init,
      headers
    });
    this.lastEndpointRttMs = nowMs() - start;

    if (!response.ok) {
      this.debugLog("response error", {
        method: init.method || "GET",
        path,
        status: response.status,
        status_text: response.statusText
      });
      throw new Error(`KBio request failed: ${response.status}`);
    }

    const data = (await response.json()) as T;
    this.debugLog("response", {
      method: init.method || "GET",
      path,
      status: response.status,
      rtt_ms: round2(this.lastEndpointRttMs),
      data
    });
    return data;
  }

  private async safeExecute<T>(fn: () => Promise<T>): Promise<T | null> {
    try {
      return await fn();
    } catch (error) {
      this.debugLog("sdk error", error);
      return null;
    }
  }

  private debugLog(message: string, ...args: unknown[]): void {
    if (!this.config.debug) return;
    console.debug(`[KBio SDK] ${message}`, ...args);
  }
}

const ZONE_MAP: Record<string, number> = {
  KeyQ: 1,
  KeyA: 1,
  KeyZ: 1,
  Digit1: 1,
  Backquote: 1,
  KeyW: 2,
  KeyS: 2,
  KeyX: 2,
  Digit2: 2,
  KeyE: 3,
  KeyD: 3,
  KeyC: 3,
  Digit3: 3,
  KeyR: 4,
  KeyF: 4,
  KeyV: 4,
  Digit4: 4,
  KeyT: 5,
  KeyG: 5,
  KeyB: 5,
  Digit5: 5,
  KeyY: 6,
  KeyH: 6,
  KeyN: 6,
  Digit6: 6,
  KeyU: 7,
  KeyJ: 7,
  KeyM: 7,
  Digit7: 7,
  KeyI: 8,
  KeyK: 8,
  Comma: 8,
  Digit8: 8,
  KeyO: 9,
  KeyL: 9,
  Period: 9,
  Digit9: 9,
  KeyP: 10,
  Digit0: 10,
  Minus: 10,
  Equal: 10,
  BracketLeft: 10,
  BracketRight: 10,
  Backslash: 10,
  Slash: 10,
  Semicolon: 10,
  Quote: 10,
  Space: 11,
  Backspace: 11,
  Delete: 11,
  Enter: 11,
  Tab: 11,
  Escape: 11,
  ShiftLeft: 11,
  ShiftRight: 11,
  ControlLeft: 11,
  ControlRight: 11,
  AltLeft: 11,
  AltRight: 11,
  MetaLeft: 11,
  MetaRight: 11,
  ArrowUp: 11,
  ArrowDown: 11,
  ArrowLeft: 11,
  ArrowRight: 11
};

function mapZoneId(code: string): number {
  return ZONE_MAP[code] || 0;
}

function classifyKey(event: KeyboardEvent): KeyClass {
  const code = event.code || "";
  if (code.startsWith("Key")) return "ALPHA";
  if (code.startsWith("Digit")) return "NUMBER";
  if (code.startsWith("Numpad")) {
    if (code === "NumpadEnter") return "ENTER";
    if (code === "NumpadDecimal") return "SYMBOL";
    if (
      code === "NumpadAdd" ||
      code === "NumpadSubtract" ||
      code === "NumpadMultiply" ||
      code === "NumpadDivide"
    ) {
      return "SYMBOL";
    }
    return "NUMBER";
  }
  if (code === "Space") return "SPACE";
  if (code === "Enter") return "ENTER";
  if (code === "Backspace") return "BACKSPACE";
  if (code === "Delete") return "DELETE";
  if (code === "Tab") return "TAB";
  if (code === "Escape") return "ESCAPE";
  if (code.startsWith("Arrow")) return "ARROW";
  if (code.startsWith("Shift") || code.startsWith("Control") || code.startsWith("Alt") || code.startsWith("Meta")) {
    return "MODIFIER";
  }
  if (/^F\d{1,2}$/.test(code)) return "FUNCTION";
  if (
    code === "BracketLeft" ||
    code === "BracketRight" ||
    code === "Backslash" ||
    code === "Slash" ||
    code === "Semicolon" ||
    code === "Quote" ||
    code === "Comma" ||
    code === "Period" ||
    code === "Minus" ||
    code === "Equal" ||
    code === "Backquote"
  ) {
    return "SYMBOL";
  }
  return "UNKNOWN";
}

function classifyZoneType(keyClass: KeyClass, code?: string): ZoneType {
  const safeCode = code || "";
  if (keyClass === "ALPHA") return "ALPHA";
  if (keyClass === "NUMBER") return "NUMBER";
  if (keyClass === "MODIFIER") return "MODIFIER";
  if (
    keyClass === "SPACE" ||
    keyClass === "ENTER" ||
    keyClass === "BACKSPACE" ||
    keyClass === "DELETE" ||
    keyClass === "TAB" ||
    keyClass === "ESCAPE" ||
    keyClass === "ARROW"
  ) {
    return "NAV_EDIT";
  }
  if (safeCode.startsWith("Numpad")) return "NUMBER";
  return "SPECIAL";
}

function extractPressure(event: KeyboardEvent): number {
  const anyEvent = event as KeyboardEvent & { force?: number };
  const pressure = typeof anyEvent.force === "number" ? anyEvent.force : 0.5;
  if (Number.isNaN(pressure)) return 0.5;
  return Math.min(1, Math.max(0, pressure));
}

function resolveInputSource(event: KeyboardEvent): InputSource {
  const numpadLocation =
    typeof KeyboardEvent !== "undefined" && "DOM_KEY_LOCATION_NUMPAD" in KeyboardEvent
      ? KeyboardEvent.DOM_KEY_LOCATION_NUMPAD
      : 3;
  if (event.location === numpadLocation) return "PAD";
  if ("ontouchstart" in window && navigator.maxTouchPoints > 0) return "TOUCH";
  return "STD";
}

function buildKeyFlags(event: KeyboardEvent): number {
  let flags = 0;
  if (event.repeat) flags |= KEY_FLAGS.REPEAT;
  if (event.isComposing) flags |= KEY_FLAGS.COMPOSED;
  if (!event.isTrusted) flags |= KEY_FLAGS.UNTRUSTED;
  if (event.shiftKey || event.ctrlKey || event.altKey || event.metaKey) flags |= KEY_FLAGS.MODIFIED;
  if (event.getModifierState?.("CapsLock")) flags |= KEY_FLAGS.CAPS_LOCK;
  if (event.getModifierState?.("NumLock")) flags |= KEY_FLAGS.NUM_LOCK;
  if (event.getModifierState?.("ScrollLock")) flags |= KEY_FLAGS.SCROLL_LOCK;
  return flags;
}

function isTextInputElement(target: HTMLElement): boolean {
  if (target instanceof HTMLTextAreaElement) return true;
  if (target instanceof HTMLInputElement) return true;
  if (target.isContentEditable) return true;
  return false;
}

function resolveFieldKind(target: HTMLElement): string {
  if (target instanceof HTMLInputElement) {
    const type = (target.type || "text").toLowerCase();
    if (type === "email") return "email";
    if (type === "tel") return "tel";
    if (type === "number") return "number";
    if (type === "search") return "search";
    if (type === "text") return "text";
    return "other";
  }
  if (target instanceof HTMLTextAreaElement) return "text";
  return "other";
}

function hasAutocomplete(target: HTMLElement): boolean {
  if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
    const value = target.autocomplete?.toLowerCase();
    return Boolean(value && value !== "off");
  }
  return false;
}

function isPasswordInput(target: HTMLElement): boolean {
  return target instanceof HTMLInputElement && target.type === "password";
}

function isRedactedElement(target: HTMLElement): boolean {
  if (target.closest?.('[data-kbio-redact="true"]')) return true;
  if (target.closest?.(".kbio-redact")) return true;
  return false;
}

function bucketCount(count: number, thresholds: number[]): string {
  if (count === 0) return "0";
  if (thresholds.length >= 5) {
    if (count <= thresholds[2]) return `1-${thresholds[2]}`;
    if (count <= thresholds[3]) return `${thresholds[2] + 1}-${thresholds[3]}`;
    if (count <= thresholds[4]) return `${thresholds[3] + 1}-${thresholds[4]}`;
    return `${thresholds[4] + 1}+`;
  }
  if (thresholds.length >= 4) {
    if (count <= thresholds[2]) return `1-${thresholds[2]}`;
    if (count <= thresholds[3]) return `${thresholds[2] + 1}-${thresholds[3]}`;
    return `${thresholds[3] + 1}+`;
  }
  return String(count);
}

function hashTextFast(value: string | null): string {
  if (!value) return "h0";
  if (typeof TextEncoder !== "undefined") {
    const bytes = new TextEncoder().encode(value);
    return `h${simpleHash(bytes).slice(0, 12)}`;
  }
  return `h${simpleHash(new Uint8Array(value.split("").map((ch) => ch.charCodeAt(0))))}`;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function normalizeWheelDelta(event: WheelEvent): number {
  let delta = Math.hypot(event.deltaX || 0, event.deltaY || 0);
  if (event.deltaMode === 1) {
    delta *= 16;
  } else if (event.deltaMode === 2) {
    delta *= 800;
  }
  return round2(delta);
}

function resolveEventTarget(event: Event): EventTarget | null {
  return event.target || null;
}

function extractPointerPoint(
  event: PointerEvent | MouseEvent | TouchEvent
): { x: number; y: number; pointerType: string } | null {
  if ("touches" in event) {
    const touch = event.touches[0] || event.changedTouches[0];
    if (!touch) return null;
    return { x: touch.clientX, y: touch.clientY, pointerType: "touch" };
  }
  const pe = event as PointerEvent & { pointerType?: string };
  return {
    x: pe.clientX,
    y: pe.clientY,
    pointerType: pe.pointerType || "mouse"
  };
}

let lastTouchTapAt = 0;

function classifyClickType(
  event: PointerEvent | MouseEvent | TouchEvent,
  gesture: MouseGestureState | null
): number {
  const pointerLike = event as PointerEvent & { pointerType?: string };
  const isTouchPointer = pointerLike.pointerType === "touch";

  if ("touches" in event || isTouchPointer) {
    const now = performance.now();
    const duration = gesture ? now - gesture.startPerf : 0;
    const displacement = gesture ? Math.hypot(gesture.lastX - gesture.startX, gesture.lastY - gesture.startY) : 0;
    if (duration > 600) return 7;
    if (displacement > 40) return 8;
    if (now - lastTouchTapAt < 300) {
      lastTouchTapAt = 0;
      return 6;
    }
    lastTouchTapAt = now;
    return 5;
  }
  const mouseEvent = event as MouseEvent;
  if (mouseEvent.button === 0) return 1;
  if (mouseEvent.button === 1) return 3;
  if (mouseEvent.button === 2) return 2;
  return 0;
}

let historyPatchedGlobal = false;

function patchHistoryForLocationChange(): void {
  if (historyPatchedGlobal) return;
  historyPatchedGlobal = true;
  const notify = () => window.dispatchEvent(new Event("kbio:locationchange"));
  const wrap = (method: "pushState" | "replaceState") => {
    const original = history[method];
    const wrapped = (...args: Parameters<History["pushState"]>) => {
      const result = original.apply(history, args as any);
      notify();
      return result;
    };
    history[method] = wrapped as History["pushState"];
  };
  wrap("pushState");
  wrap("replaceState");
}

function matchesPattern(path: string, pattern: string, match?: "exact" | "prefix" | "regex"): boolean {
  if (match === "exact") return path === pattern;
  if (match === "prefix" || !match) return path.startsWith(pattern);
  if (match === "regex") {
    try {
      return new RegExp(pattern).test(path);
    } catch (error) {
      return false;
    }
  }
  return false;
}

function matchesRouteList(path: string, patterns: string[]): boolean {
  return patterns.some((pattern) => matchesRoutePattern(path, pattern));
}

function matchesRoutePattern(path: string, pattern: string): boolean {
  if (!pattern) return false;
  if (pattern.includes("*")) {
    const regex = new RegExp(`^${escapeRegex(pattern).replace(/\\\*/g, ".*")}$`);
    return regex.test(path);
  }
  return path.startsWith(pattern);
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function isBrowser(): boolean {
  return typeof window !== "undefined" && typeof document !== "undefined";
}

function joinUrl(base: string, path: string): string {
  const normalizedBase = base.replace(/\/+$/, "");
  const normalizedPath = path.replace(/^\/+/, "");
  return `${normalizedBase}/${normalizedPath}`;
}

function createId(prefix: string): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

function createUuid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (ch) => {
    const rnd = Math.random() * 16;
    const val = ch === "x" ? rnd : (rnd % 4) + 8;
    return Math.floor(val).toString(16);
  });
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value
  );
}

function safeText(text: string | null): string | undefined {
  if (!text) return undefined;
  const trimmed = text.trim();
  if (!trimmed) return undefined;
  return trimmed.slice(0, 120);
}

function getOrCreateDeviceId(storageKey: string): string {
  if (!isBrowser()) return createId("dev");

  try {
    const storage = window.localStorage;
    const existing = storage.getItem(storageKey);
    if (existing) return existing;
    const cookieId = readCookie(storageKey);
    if (cookieId) {
      storage.setItem(storageKey, cookieId);
      return cookieId;
    }
    const id = createId("dev");
    storage.setItem(storageKey, id);
    writeCookie(storageKey, id, 730);
    return id;
  } catch (error) {
    const cookieId = readCookie(storageKey);
    if (cookieId) return cookieId;
    const id = createId("dev");
    writeCookie(storageKey, id, 730);
    return id;
  }
}

function getOrCreateSessionId(storageKey: string): string {
  if (!isBrowser()) return createId("sess");
  try {
    const existing = window.sessionStorage.getItem(storageKey);
    if (existing) return existing;
    const id = createId("sess");
    window.sessionStorage.setItem(storageKey, id);
    return id;
  } catch (error) {
    return createId("sess");
  }
}

function getOrCreatePulseId(storageKey: string): number {
  if (!isBrowser()) return 0;
  try {
    const existing = window.sessionStorage.getItem(storageKey);
    if (existing) return Number(existing);
    window.sessionStorage.setItem(storageKey, "0");
    return 0;
  } catch (error) {
    return 0;
  }
}

function readCookie(key: string): string | null {
  try {
    const escaped = key.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, "\\$&");
    const match = document.cookie.match(new RegExp(`(?:^|; )${escaped}=([^;]*)`));
    return match ? decodeURIComponent(match[1]) : null;
  } catch (error) {
    return null;
  }
}

function extractPointerPressure(event: PointerEvent | MouseEvent | TouchEvent): number {
  const anyEvent = event as PointerEvent & { pressure?: number };
  if (typeof anyEvent.pressure === "number") {
    return Math.min(1, Math.max(0, anyEvent.pressure));
  }
  if ("touches" in event && event.touches && event.touches.length > 0) {
    const touch = event.touches[0] as Touch & { force?: number };
    const force = typeof touch.force === "number" ? touch.force : 0.5;
    return Math.min(1, Math.max(0, force));
  }
  return 0.5;
}

function writeCookie(key: string, value: string, days: number): void {
  try {
    const expires = new Date(Date.now() + days * 864e5).toUTCString();
    document.cookie = `${key}=${encodeURIComponent(value)}; expires=${expires}; path=/; SameSite=Lax`;
  } catch (error) {
    // Ignore cookie failures.
  }
}

class TimeoutError extends Error {}

function nowMs(): number {
  return typeof performance !== "undefined" ? performance.now() : Date.now();
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => reject(new TimeoutError("timeout")), timeoutMs);
  });
  const result = await Promise.race([promise, timeoutPromise]);
  if (timeoutId !== undefined) clearTimeout(timeoutId);
  return result as T;
}

function supportsCanvas(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return !!canvas.getContext("2d");
  } catch (error) {
    return false;
  }
}

function supportsWebgl(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return !!canvas.getContext("webgl");
  } catch (error) {
    return false;
  }
}

function supportsWebgl2(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return !!canvas.getContext("webgl2");
  } catch (error) {
    return false;
  }
}

function supportsLocalStorage(): boolean {
  try {
    const key = "__kbio_test__";
    window.localStorage.setItem(key, key);
    window.localStorage.removeItem(key);
    return true;
  } catch (error) {
    return false;
  }
}

async function openIndexedDb(dbName: string, storeName: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(dbName, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(storeName)) {
        db.createObjectStore(storeName);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function readIndexedDbValue(
  dbName: string,
  storeName: string,
  key: string
): Promise<string | null> {
  const db = await openIndexedDb(dbName, storeName);
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readonly");
    const store = tx.objectStore(storeName);
    const req = store.get(key);
    req.onsuccess = () => resolve((req.result as string) || null);
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => db.close();
    tx.onerror = () => db.close();
  });
}

async function writeIndexedDbValue(
  dbName: string,
  storeName: string,
  key: string,
  value: string
): Promise<void> {
  const db = await openIndexedDb(dbName, storeName);
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    const store = tx.objectStore(storeName);
    const req = store.put(value, key);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => db.close();
    tx.onerror = () => db.close();
  });
}

async function hashString(input: string): Promise<string> {
  const encoder = new TextEncoder();
  return hashBuffer(encoder.encode(input).buffer);
}

async function hashBuffer(buffer: ArrayBuffer): Promise<string> {
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const hash = await crypto.subtle.digest("SHA-256", buffer);
    return `sha256:${toHex(new Uint8Array(hash))}`;
  }
  const fallback = simpleHash(new Uint8Array(buffer));
  return `sha256:${fallback}`;
}

function simpleHash(bytes: Uint8Array): string {
  let hash = 5381;
  for (const byte of bytes) {
    hash = (hash * 33) ^ byte;
  }
  const hex = (hash >>> 0).toString(16).padStart(8, "0");
  return hex.repeat(8);
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

function estimateJsonBytes(payload: unknown): number {
  try {
    const json = JSON.stringify(payload);
    if (typeof TextEncoder !== "undefined") {
      return new TextEncoder().encode(json).length;
    }
    return json.length;
  } catch (error) {
    return 0;
  }
}

function sanitizeNumber(value: number | undefined): number | undefined {
  if (value === undefined || Number.isNaN(value)) return undefined;
  if (!Number.isFinite(value)) return undefined;
  return value < 0 ? 0 : value;
}

function percentile(values: number[], p: number): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.floor(p * (sorted.length - 1))));
  return Math.round(sorted[idx]);
}

function downsampleAndQuantize(
  data: ArrayLike<number>,
  srcWidth: number,
  srcHeight: number,
  dstWidth: number,
  dstHeight: number
): { width: number; height: number; pixels: number[] } {
  const pixels: number[] = [];
  const xRatio = srcWidth / dstWidth;
  const yRatio = srcHeight / dstHeight;

  for (let y = 0; y < dstHeight; y += 1) {
    for (let x = 0; x < dstWidth; x += 1) {
      const startX = Math.floor(x * xRatio);
      const endX = Math.min(srcWidth, Math.floor((x + 1) * xRatio));
      const startY = Math.floor(y * yRatio);
      const endY = Math.min(srcHeight, Math.floor((y + 1) * yRatio));

      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      let count = 0;

      for (let yy = startY; yy < endY; yy += 1) {
        for (let xx = startX; xx < endX; xx += 1) {
          const idx = (yy * srcWidth + xx) * 4;
          r += data[idx] || 0;
          g += data[idx + 1] || 0;
          b += data[idx + 2] || 0;
          a += data[idx + 3] || 0;
          count += 1;
        }
      }

      const scale = count || 1;
      const qr = quantize4bit(r / scale);
      const qg = quantize4bit(g / scale);
      const qb = quantize4bit(b / scale);
      const qa = quantize4bit(a / scale);
      pixels.push(qr, qg, qb, qa);
    }
  }

  return { width: dstWidth, height: dstHeight, pixels };
}

function quantize4bit(value: number): number {
  return Math.max(0, Math.min(15, Math.round(value / 17)));
}

function summarizePixels(pixels: number[]): PixelStats {
  let sum = 0;
  let sumSq = 0;
  let min = 1;
  let max = 0;
  let saturationCount = 0;
  const unique = new Set<string>();

  for (let i = 0; i < pixels.length; i += 4) {
    const r = (pixels[i] ?? 0) / 15;
    const g = (pixels[i + 1] ?? 0) / 15;
    const b = (pixels[i + 2] ?? 0) / 15;
    const a = (pixels[i + 3] ?? 0) / 15;
    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    sum += luma;
    sumSq += luma * luma;
    min = Math.min(min, luma);
    max = Math.max(max, luma);
    if (Math.max(r, g, b) - Math.min(r, g, b) > 0.6) {
      saturationCount += 1;
    }
    unique.add(`${pixels[i]}-${pixels[i + 1]}-${pixels[i + 2]}-${pixels[i + 3]}-${a.toFixed(2)}`);
  }

  const count = Math.max(1, pixels.length / 4);
  const mean = sum / count;
  const variance = Math.max(0, sumSq / count - mean * mean);
  return {
    mean_luma: Number(mean.toFixed(4)),
    stdev_luma: Number(Math.sqrt(variance).toFixed(4)),
    min_luma: Number(min.toFixed(4)),
    max_luma: Number(max.toFixed(4)),
    unique_colors: unique.size,
    saturation_ratio: Number((saturationCount / count).toFixed(4))
  };
}

function detectPixelAnomaly(stats: PixelStats): PixelAnomaly {
  const isUniform = stats.stdev_luma < 0.02 || stats.unique_colors < 8;
  const isHighVariance = stats.stdev_luma > 0.35 || stats.unique_colors > 200;
  let note = "normal";
  if (isUniform) note = "uniform_or_flat";
  if (isHighVariance) note = "high_variance_or_noisy";
  return {
    is_uniform: isUniform,
    is_high_variance: isHighVariance,
    note
  };
}

function detectPixelImperfections(
  pixels: number[],
  width: number,
  height: number
): PixelImperfections {
  const deltas: Array<{ x: number; y: number; delta: number; rgba4: [number, number, number, number] }> = [];
  let sum = 0;
  let max = 0;
  let outlierCount = 0;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const idx = (y * width + x) * 4;
      const current = [
        pixels[idx] ?? 0,
        pixels[idx + 1] ?? 0,
        pixels[idx + 2] ?? 0,
        pixels[idx + 3] ?? 0
      ] as [number, number, number, number];

      const local = localAverage(pixels, width, height, x, y);
      const delta =
        (Math.abs(current[0] - local[0]) +
          Math.abs(current[1] - local[1]) +
          Math.abs(current[2] - local[2]) +
          Math.abs(current[3] - local[3])) /
        4;

      sum += delta;
      if (delta > max) max = delta;
      if (delta >= 2) outlierCount += 1;
      deltas.push({ x, y, delta: Number(delta.toFixed(3)), rgba4: current });
    }
  }

  deltas.sort((a, b) => b.delta - a.delta);
  const hotspots = deltas.slice(0, 12);
  const meanDelta = sum / Math.max(1, width * height);
  return {
    mean_delta: Number(meanDelta.toFixed(3)),
    max_delta: Number(max.toFixed(3)),
    outlier_ratio: Number((outlierCount / Math.max(1, width * height)).toFixed(4)),
    hotspots
  };
}

function localAverage(
  pixels: number[],
  width: number,
  height: number,
  x: number,
  y: number
): [number, number, number, number] {
  let r = 0;
  let g = 0;
  let b = 0;
  let a = 0;
  let count = 0;
  for (let yy = Math.max(0, y - 1); yy <= Math.min(height - 1, y + 1); yy += 1) {
    for (let xx = Math.max(0, x - 1); xx <= Math.min(width - 1, x + 1); xx += 1) {
      const idx = (yy * width + xx) * 4;
      r += pixels[idx] ?? 0;
      g += pixels[idx + 1] ?? 0;
      b += pixels[idx + 2] ?? 0;
      a += pixels[idx + 3] ?? 0;
      count += 1;
    }
  }
  const scale = count || 1;
  return [
    Number((r / scale).toFixed(2)),
    Number((g / scale).toFixed(2)),
    Number((b / scale).toFixed(2)),
    Number((a / scale).toFixed(2))
  ];
}
