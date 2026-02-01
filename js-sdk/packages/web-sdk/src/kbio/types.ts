export type ConsentState = "unknown" | "granted" | "denied";
export type ConsentMode = "required" | "optional" | "disabled";
export type CollectionTier = "minimal" | "standard" | "extended";
export type FingerprintMode = "fast" | "deep" | "continuous";
export type DegradationPolicy = "collect_minimal" | "collect_standard" | "halt";
export type AppEventTransformResult = { name?: string; props?: Record<string, unknown> } | void;
export type AppEventTransform = (name: string, props: Record<string, unknown>) => AppEventTransformResult;
export type MultiTabRole = "leader" | "follower" | "none";
export type MultiTabChannel = "broadcast_channel" | "storage_event" | "none";
export type MultiTabHiddenPolicy = "relinquish" | "backoff";
export type DiagnosticsExporter = (snapshot: KbioDiagnostics) => void;
export type DiagnosticsExportOptions = {
  interval_ms?: number;
  max_calls_per_minute?: number;
  include_recent_errors?: boolean;
};

export type KbioEventName =
  | "error"
  | "warning"
  | "payload_queued"
  | "payload_sent"
  | "payload_failed"
  | "assessment_received"
  | "consent_changed"
  | "leader_changed";

export interface KbioAssessment {
  score: number; // 0..100
  decision?: "allow" | "challenge_recommended" | "deny" | string;
  risk_level?: "low" | "medium" | "high" | string;
  assessment_id: string;
  session_id: string;
  device_id: string;
  calculated_at: string;
  expires_at?: string;
  top_factors?: Array<{ signal: string; weight: number; summary: string }>;
  action?: { name: string; id?: string };
}

export type KbioErrorCode =
  | "NOT_INITIALIZED"
  | "CONSENT_DENIED"
  | "COMPATIBILITY_BLOCKED"
  | "TIMEOUT"
  | "NETWORK"
  | "BACKEND_5XX"
  | "UNAUTHORIZED"
  | "BAD_REQUEST"
  | "UNKNOWN";

export class KbioError extends Error {
  readonly code: KbioErrorCode;
  readonly recommended_action: "CHALLENGE" | "DENY" | "ALLOW" | "RETRY";

  constructor(input: { code: KbioErrorCode; message: string; recommended_action: KbioError["recommended_action"] }) {
    super(input.message);
    this.name = "KbioError";
    this.code = input.code;
    this.recommended_action = input.recommended_action;
  }
}

export interface KbioConfig {
  app_id: string;
  api_key: string;
  endpoint: string;
  auto_send?: boolean;
  send_interval?: number;

  privacy?: {
    consent_mode?: ConsentMode;
    collection_tier?: CollectionTier;
    respect_privacy_signals?: boolean;
    extended_mouse_ack?: boolean;

    redaction_selectors?: string[];
    route_redaction?: { path_prefixes?: string[] };
    url_query_allowlist?: string[];
  };

  collectors?: {
    keyboard?: {
      enabled?: boolean;
      max_events?: number;
      flush_threshold?: number;
      max_pending_keydowns?: number;
      timing?: { enabled?: boolean };
      field_context?: { enabled?: boolean; max_contexts?: number };
      sensors?: {
        enabled?: boolean;
        max_hz?: number;
        orientation?: boolean;
        motion?: boolean;
        ambient_light?: boolean;
        screen_orientation?: boolean;
      };
      state?: { enabled?: boolean; max_snapshots?: number; snapshot_interval_ms?: number };
      ime?: { enabled?: boolean };
      paste?: { enabled?: boolean };
      diagnostics?: { perf_marks?: boolean; sample_rate?: number };
    };
    mouse?: {
      enabled?: boolean;
      sample_hz?: number;
      idle_threshold_ms?: number;
      max_duration_ms?: number;
      max_gestures?: number;
      click_detection?: {
        tap_max_duration_ms?: number;
        tap_max_movement_px?: number;
        double_tap_max_gap_ms?: number;
        double_tap_max_distance_px?: number;
        long_press_min_ms?: number;
        swipe_min_distance_px?: number;
      };
      batch_aggregates?: { enabled?: boolean; max_gestures?: number };
    };
    device?: { enabled?: boolean };
    network?: { enabled?: boolean };
  };

  fingerprint?: {
    mode?: FingerprintMode;
    timeout_ms?: number;
    enable_cache?: boolean;
    cache_ttl_ms?: number;
    use_workers?: boolean;
    endpoint?: string;
    sample_interval_ms?: number;
    allow_audio_input?: boolean;
  };

  critical_actions?: Array<{
    name: string;
    selector: string;
    event?: string;
    url?: string;
    url_pattern?: string | RegExp;
  }>;

  page_configs?: Array<{
    match: { path_prefix?: string; path_exact?: string; path_regex?: string | RegExp };
    config: Partial<KbioConfig>;
  }>;

  app_events?: {
    allowed_event_names?: string[];
    allowed_prop_keys?: string[];
    max_events_per_minute?: number;
    event_name_prefixes?: string[];
    event_name_required_prefix?: string;
    transform?: AppEventTransform;
    transform_timeout_ms?: number;
  };

  multitab?: {
    enabled?: boolean;
    lease_ttl_ms?: number;
    renew_interval_ms?: number;
    claim_jitter_ms?: number;
    visibility_preference?: boolean;
    visibility_hysteresis_ms?: number;
    hidden_policy?: MultiTabHiddenPolicy;
    hidden_backoff_multiplier?: number;
    allow_non_leader_critical_flush?: boolean;
    device_id_sharing?: boolean;
  };

  transport?: {
    mode?: "continuous" | "hybrid" | "manual";
    send_interval_ms?: number;
    max_batch_bytes?: number;
    max_queue_bytes?: number;
    max_queue_age_ms?: number;
    retry?: {
      max_attempts?: number;
      base_delay_ms?: number;
      max_delay_ms?: number;
      jitter?: boolean;
    };
    backpressure_policy?: "drop_oldest" | "drop_newest" | "halt_collection";
    queue_storage?: "memory" | "indexeddb" | "disabled";
    enable_multitab_leader?: boolean;
  };

  identity?: {
    storage?: "localstorage" | "memory";
  };

  compatibility?: {
    degradation_policy?: DegradationPolicy;
    include_user_agent?: boolean;
    revalidate_on_pageshow?: boolean;
  };

  assessment?: {
    endpoint?: string;
    timeoutMs?: number;
    cacheTtlMs?: number;
  };

  diagnostics?: {
    enabled?: boolean;
    debug?: boolean;
    long_task_monitoring?: boolean;
    long_task_warn_ms?: number;
    persistence?: {
      enabled?: boolean;
      storage?: "session" | "local";
      ttl_ms?: number;
      max_bytes?: number;
    };
  };

  extensions?: {
    enabled?: boolean;
    max_modules?: number;
    max_payload_bytes?: number;
    hook_timeout_ms?: number;
  };
}

export interface KbioHealth {
  status: "ok" | "degraded" | "blocked";
  reasons: string[];
  capabilities: Record<string, unknown>;
}

export interface KbioDiagnostics {
  sdk: { name: string; version: string; instance_id: string };
  capabilities: Record<string, unknown>;
  privacy: { consent_state: ConsentState; collection_tier: CollectionTier };
  transport: { queued: number; sent: number; failed: number };
  counters: Record<string, number>;
  recentErrors: { code: string; message: string; at: string }[];
  performance?: {
    long_task_count: number;
    long_task_total_ms: number;
    long_task_max_ms: number;
    supported: boolean;
    reason?: string;
  };
  multitab?: {
    enabled: boolean;
    role: MultiTabRole;
    channel: MultiTabChannel;
    lease_expires_at_ms: number | null;
    last_role_change_at?: string;
    visibility_state?: "visible" | "hidden" | "prerender" | "unknown";
    visibility_preference_enabled?: boolean;
    last_visibility_change_at?: string;
    counters: Record<string, number>;
    reasons?: string[];
  };
}

export interface IdentifyInput {
  user_id_hash?: string;
  user_handle_hash?: string;
}

export interface ConsentInput {
  fraudPrevention: boolean;
}

export interface ConsentSnapshot {
  state: ConsentState;
  updatedAt?: string;
  source?: string;
}

export interface SelfTestResult {
  status: "ok" | "degraded" | "blocked";
  checks: Array<{ name: string; ok: boolean; details?: string }>;
}

export interface PersistedDiagnostics {
  saved_at: string;
  expires_at: string;
  counters: Record<string, number>;
  last_error?: { code: string; at: string };
  recent_error_codes?: string[];
}

export interface KbioExtensionContext {
  sdk: { name: string; version: string; instance_id: string };
  identity: { device_id: string; session_id: string; session_pulse: number; user?: IdentifyInput };
  privacy: { consent_state: ConsentState; collection_tier: CollectionTier };
  capabilities?: Record<string, unknown>;
  page_path?: string;
  now_ms: number;
}

export interface KbioExtensionModule {
  id: string;
  version?: string;
  collection_tiers: CollectionTier[];
  required_capabilities?: string[];
  budgets: { max_payload_bytes: number; max_hook_time_ms: number };
  hooks?: {
    init?: (ctx: KbioExtensionContext) => void;
    start?: (ctx: KbioExtensionContext) => void;
    stop?: (ctx: KbioExtensionContext) => void;
    buildPayload?: (ctx: KbioExtensionContext) => Record<string, unknown> | undefined;
  };
}

export type ExtensionRegisterResult = { ok: true } | { ok: false; reason: string };

export type Unsubscribe = () => void;

export interface Kbio {
  init(config: KbioConfig): void;
  updateConfig(partialConfig: Partial<KbioConfig>): void;
  destroy(): void;

  identify(input: IdentifyInput): void;
  clearIdentity(): void;
  getIdentity(): {
    device_id: string;
    session_id: string;
    session_pulse: number;
    user?: IdentifyInput;
  };

  setConsent(consent: ConsentInput, source?: string): void;
  getConsent(): ConsentSnapshot;
  optOut(reason?: string): Promise<void>;
  optIn(source?: string): void;
  reset(): Promise<void>;

  track(name: string, props?: Record<string, unknown>): void;
  setEventAllowlist(input: { allowed_event_names?: string[]; allowed_prop_keys?: string[] }): void;
  registerExtension(module: KbioExtensionModule): ExtensionRegisterResult;

  flush(options?: { timeoutMs?: number }): Promise<{ sent: number; failed: number }>;

  getRiskScore(options?: {
    forceFlush?: boolean;
    action?: { name: string; id?: string };
    timeoutMs?: number;
    cacheTtlMs?: number;
  }): Promise<number>;
  getAssessment(options?: {
    forceFlush?: boolean;
    action?: { name: string; id?: string };
    timeoutMs?: number;
    cacheTtlMs?: number;
  }): Promise<KbioAssessment>;

  health(): KbioHealth;
  getDiagnostics(): KbioDiagnostics;
  setDiagnosticsExporter(
    exporter: DiagnosticsExporter | null,
    options?: DiagnosticsExportOptions
  ): Unsubscribe;
  selfTest(options?: { ping?: boolean; timeoutMs?: number }): Promise<SelfTestResult>;
  getPersistedDiagnostics(): PersistedDiagnostics | null;
  clearPersistedDiagnostics(): void;

  on(eventName: KbioEventName, cb: (payload: unknown) => void): Unsubscribe;
}
