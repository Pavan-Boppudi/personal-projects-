import type { KbioConfig } from "../types";

export interface ResolvedConfig {
  app_id: string;
  api_key: string;
  endpoint: string;
  critical_actions: Array<{
    name: string;
    selector: string;
    event: string;
    url?: string;
    url_pattern?: string | RegExp;
  }>;
  page_configs: Array<{
    match: { path_prefix?: string; path_exact?: string; path_regex?: string | RegExp };
    config: Partial<KbioConfig>;
  }>;
  privacy: {
    consent_mode: NonNullable<NonNullable<KbioConfig["privacy"]>["consent_mode"]>;
    collection_tier: NonNullable<NonNullable<KbioConfig["privacy"]>["collection_tier"]>;
    respect_privacy_signals: boolean;
    extended_mouse_ack: boolean;
    redaction_selectors: string[];
    route_redaction: { path_prefixes: string[] };
    url_query_allowlist: string[];
  };
  collectors: {
    keyboard: {
      enabled: boolean;
      max_events: number;
      flush_threshold: number;
      max_pending_keydowns: number;
      timing: { enabled: boolean };
      field_context: { enabled: boolean; max_contexts: number };
      sensors: {
        enabled: boolean;
        max_hz: number;
        orientation: boolean;
        motion: boolean;
        ambient_light: boolean;
        screen_orientation: boolean;
      };
      state: { enabled: boolean; max_snapshots: number; snapshot_interval_ms: number };
      ime: { enabled: boolean };
      paste: { enabled: boolean };
      diagnostics: { perf_marks: boolean; sample_rate: number };
    };
    mouse: {
      enabled: boolean;
      sample_hz: number;
      idle_threshold_ms: number;
      max_duration_ms: number;
      max_gestures: number;
      click_detection: {
        tap_max_duration_ms: number;
        tap_max_movement_px: number;
        double_tap_max_gap_ms: number;
        double_tap_max_distance_px: number;
        long_press_min_ms: number;
        swipe_min_distance_px: number;
      };
      batch_aggregates: { enabled: boolean; max_gestures: number };
    };
    device: { enabled: boolean };
    network: { enabled: boolean };
  };
  fingerprint: {
    mode: NonNullable<NonNullable<KbioConfig["fingerprint"]>["mode"]>;
    timeout_ms: number;
    enable_cache: boolean;
    cache_ttl_ms: number;
    use_workers: boolean;
    endpoint: string;
    sample_interval_ms: number;
    allow_audio_input: boolean;
  };
  app_events: {
    allowed_event_names: string[];
    allowed_prop_keys: string[];
    max_events_per_minute: number;
    event_name_prefixes: string[];
    event_name_required_prefix?: string;
    transform?: NonNullable<NonNullable<KbioConfig["app_events"]>["transform"]>;
    transform_timeout_ms: number;
  };
  multitab: {
    enabled: boolean;
    lease_ttl_ms: number;
    renew_interval_ms: number;
    claim_jitter_ms: number;
    visibility_preference: boolean;
    visibility_hysteresis_ms: number;
    hidden_policy: NonNullable<NonNullable<KbioConfig["multitab"]>["hidden_policy"]>;
    hidden_backoff_multiplier: number;
    allow_non_leader_critical_flush: boolean;
    device_id_sharing: boolean;
  };
  identity: {
    storage: NonNullable<NonNullable<KbioConfig["identity"]>["storage"]>;
  };
  compatibility: {
    degradation_policy: NonNullable<NonNullable<KbioConfig["compatibility"]>["degradation_policy"]>;
    include_user_agent: boolean;
    revalidate_on_pageshow: boolean;
  };
  transport: {
    mode: NonNullable<NonNullable<KbioConfig["transport"]>["mode"]>;
    send_interval_ms: number;
    max_batch_bytes: number;
    max_queue_bytes: number;
    max_queue_age_ms: number;
    retry: {
      max_attempts: number;
      base_delay_ms: number;
      max_delay_ms: number;
      jitter: boolean;
    };
    backpressure_policy: NonNullable<NonNullable<KbioConfig["transport"]>["backpressure_policy"]>;
    queue_storage: NonNullable<NonNullable<KbioConfig["transport"]>["queue_storage"]>;
    enable_multitab_leader: boolean;
  };
  assessment: {
    endpoint: string;
    timeoutMs: number;
    cacheTtlMs: number;
  };
  diagnostics: {
    enabled: boolean;
    debug: boolean;
    long_task_monitoring: boolean;
    long_task_warn_ms: number;
    persistence: {
      enabled: boolean;
      storage: "session" | "local";
      ttl_ms: number;
      max_bytes: number;
    };
  };
  extensions: {
    enabled: boolean;
    max_modules: number;
    max_payload_bytes: number;
    hook_timeout_ms: number;
  };
}

export function resolveConfig(input: KbioConfig, pagePath?: string): ResolvedConfig {
  if (!input || typeof input !== "object") {
    throw new Error("kbio: config must be an object");
  }

  const normalizedInput = normalizeInputAliases(input);
  const effectiveInput = normalizeInputAliases(applyPageConfigs(normalizedInput, pagePath ?? getCurrentPathname()));

  if (!effectiveInput.app_id || typeof effectiveInput.app_id !== "string") {
    throw new Error("kbio: app_id is required and must be a non-empty string");
  }
  if (!effectiveInput.api_key || typeof effectiveInput.api_key !== "string") {
    throw new Error("kbio: api_key is required and must be a non-empty string");
  }
  if (!effectiveInput.endpoint || typeof effectiveInput.endpoint !== "string") {
    throw new Error("kbio: endpoint is required and must be a non-empty string");
  }
  if (!/^sk_[A-Za-z0-9_\\-]+$/.test(effectiveInput.api_key)) {
    throw new Error("kbio: api_key must start with sk_ and contain only URL-safe characters");
  }

  const privacy = effectiveInput.privacy ?? {};
  const transport = effectiveInput.transport ?? {};
  const diagnostics = effectiveInput.diagnostics ?? {};
  const diagnosticsPersistence = diagnostics.persistence ?? {};
  const collectors = effectiveInput.collectors ?? {};
  const appEvents = effectiveInput.app_events ?? {};
  const fingerprint = effectiveInput.fingerprint ?? {};
  const identity = effectiveInput.identity ?? {};
  const compatibility = effectiveInput.compatibility ?? {};
  const extensions = effectiveInput.extensions ?? {};
  const multitab = effectiveInput.multitab ?? {};

  const sendInterval = clampInt(transport.send_interval_ms ?? 10_000, 1_000, 60_000);
  const maxBatchBytes = clampInt(transport.max_batch_bytes ?? 64_000, 10_000, 256_000);
  const maxQueueBytes = clampInt(transport.max_queue_bytes ?? 2_000_000, 50_000, 10_000_000);
  const maxQueueAgeMs = clampInt(transport.max_queue_age_ms ?? 30 * 60_000, 60_000, 24 * 60 * 60_000);

  const assessmentEndpoint = resolveAssessmentEndpoint(effectiveInput);

  const fingerprintMode = fingerprint.mode ?? "fast";
  if (fingerprintMode !== "fast" && fingerprintMode !== "deep" && fingerprintMode !== "continuous") {
    throw new Error("kbio: fingerprint.mode must be 'fast', 'deep', or 'continuous'");
  }

  const degradationPolicy = compatibility.degradation_policy ?? "collect_standard";
  if (degradationPolicy !== "collect_minimal" && degradationPolicy !== "collect_standard" && degradationPolicy !== "halt") {
    throw new Error("kbio: compatibility.degradation_policy must be 'collect_minimal', 'collect_standard', or 'halt'");
  }

  const identityStorage = identity.storage ?? "localstorage";
  if (identityStorage !== "localstorage" && identityStorage !== "memory") {
    throw new Error("kbio: identity.storage must be 'localstorage' or 'memory'");
  }

  const multitabEnabled =
    typeof multitab.enabled === "boolean" ? multitab.enabled : transport.enable_multitab_leader ?? false;
  const leaseTtlMs = clampInt(multitab.lease_ttl_ms ?? 5000, 1000, 60_000);
  const renewIntervalMs = clampInt(multitab.renew_interval_ms ?? 2000, 250, leaseTtlMs);
  const claimJitterMs = clampInt(multitab.claim_jitter_ms ?? 200, 0, 5000);
  const visibilityHysteresisMs = clampInt(multitab.visibility_hysteresis_ms ?? 200, 0, 5000);
  const hiddenBackoffMultiplier = clampInt(multitab.hidden_backoff_multiplier ?? 3, 1, 10);
  const hiddenPolicy = multitab.hidden_policy ?? "relinquish";
  if (hiddenPolicy !== "relinquish" && hiddenPolicy !== "backoff") {
    throw new Error("kbio: multitab.hidden_policy must be 'relinquish' or 'backoff'");
  }

  const longTaskMonitoring =
    typeof diagnostics.long_task_monitoring === "boolean" ? diagnostics.long_task_monitoring : diagnostics.debug ?? false;
  const longTaskWarnMs = clampInt(diagnostics.long_task_warn_ms ?? 200, 50, 5000);
  const persistenceEnabled = diagnosticsPersistence.enabled ?? false;
  const persistenceStorage = diagnosticsPersistence.storage === "local" ? "local" : "session";
  const persistenceTtlMs = clampInt(diagnosticsPersistence.ttl_ms ?? 5 * 60_000, 10_000, 24 * 60 * 60_000);
  const persistenceMaxBytes = clampInt(diagnosticsPersistence.max_bytes ?? 4096, 512, 64_000);

  return {
    app_id: effectiveInput.app_id,
    api_key: effectiveInput.api_key,
    endpoint: effectiveInput.endpoint,
    critical_actions: (effectiveInput.critical_actions ?? []).map((a) => ({
      name: a.name,
      selector: a.selector,
      event: a.event ?? "click",
      url: a.url,
      url_pattern: a.url_pattern
    })),
    page_configs: effectiveInput.page_configs ?? [],
    privacy: {
      consent_mode: privacy.consent_mode ?? "required",
      collection_tier: privacy.collection_tier ?? "standard",
      respect_privacy_signals: privacy.respect_privacy_signals ?? true,
      extended_mouse_ack: privacy.extended_mouse_ack ?? false,
      redaction_selectors: privacy.redaction_selectors ?? [".kbio-redact", "[data-kbio-redact='true']"],
      route_redaction: { path_prefixes: privacy.route_redaction?.path_prefixes ?? [] },
      url_query_allowlist: privacy.url_query_allowlist ?? []
    },
    collectors: {
      keyboard: {
        enabled: collectors.keyboard?.enabled ?? true,
        max_events: clampInt(collectors.keyboard?.max_events ?? 2000, 100, 50_000),
        flush_threshold: clampInt(collectors.keyboard?.flush_threshold ?? 200, 50, 5000),
        max_pending_keydowns: clampInt(collectors.keyboard?.max_pending_keydowns ?? 500, 50, 5000),
        timing: { enabled: collectors.keyboard?.timing?.enabled ?? true },
        field_context: {
          enabled: collectors.keyboard?.field_context?.enabled ?? true,
          max_contexts: clampInt(collectors.keyboard?.field_context?.max_contexts ?? 200, 20, 2000)
        },
        sensors: {
          enabled: collectors.keyboard?.sensors?.enabled ?? true,
          max_hz: clampInt(collectors.keyboard?.sensors?.max_hz ?? 15, 1, 60),
          orientation: collectors.keyboard?.sensors?.orientation ?? true,
          motion: collectors.keyboard?.sensors?.motion ?? true,
          ambient_light: collectors.keyboard?.sensors?.ambient_light ?? true,
          screen_orientation: collectors.keyboard?.sensors?.screen_orientation ?? true
        },
        state: {
          enabled: collectors.keyboard?.state?.enabled ?? true,
          max_snapshots: clampInt(collectors.keyboard?.state?.max_snapshots ?? 200, 20, 2000),
          snapshot_interval_ms: clampInt(collectors.keyboard?.state?.snapshot_interval_ms ?? 5000, 250, 60_000)
        },
        ime: { enabled: collectors.keyboard?.ime?.enabled ?? true },
        paste: { enabled: collectors.keyboard?.paste?.enabled ?? true },
        diagnostics: {
          perf_marks: collectors.keyboard?.diagnostics?.perf_marks ?? false,
          sample_rate: clampInt(collectors.keyboard?.diagnostics?.sample_rate ?? 50, 1, 1000)
        }
      },
      mouse: {
        enabled: collectors.mouse?.enabled ?? true,
        sample_hz: clampInt(collectors.mouse?.sample_hz ?? 30, 1, 120),
        idle_threshold_ms: clampInt(collectors.mouse?.idle_threshold_ms ?? 500, 50, 5000),
        max_duration_ms: clampInt(collectors.mouse?.max_duration_ms ?? 5000, 250, 20_000),
        max_gestures: clampInt(collectors.mouse?.max_gestures ?? 500, 10, 50_000),
        click_detection: {
          tap_max_duration_ms: clampInt(collectors.mouse?.click_detection?.tap_max_duration_ms ?? 250, 50, 1000),
          tap_max_movement_px: clampInt(collectors.mouse?.click_detection?.tap_max_movement_px ?? 12, 1, 80),
          double_tap_max_gap_ms: clampInt(collectors.mouse?.click_detection?.double_tap_max_gap_ms ?? 300, 80, 1000),
          double_tap_max_distance_px: clampInt(
            collectors.mouse?.click_detection?.double_tap_max_distance_px ?? 24,
            4,
            120
          ),
          long_press_min_ms: clampInt(collectors.mouse?.click_detection?.long_press_min_ms ?? 500, 250, 2000),
          swipe_min_distance_px: clampInt(collectors.mouse?.click_detection?.swipe_min_distance_px ?? 80, 20, 500)
        },
        batch_aggregates: {
          enabled: collectors.mouse?.batch_aggregates?.enabled ?? false,
          max_gestures: clampInt(collectors.mouse?.batch_aggregates?.max_gestures ?? 200, 10, 5000)
        }
      },
      device: { enabled: collectors.device?.enabled ?? true },
      network: { enabled: collectors.network?.enabled ?? true }
    },
    fingerprint: {
      mode: fingerprintMode,
      timeout_ms: clampInt(fingerprint.timeout_ms ?? 1000, 50, 120_000),
      enable_cache: fingerprint.enable_cache ?? true,
      cache_ttl_ms: clampInt(fingerprint.cache_ttl_ms ?? 24 * 60 * 60_000, 60_000, 7 * 24 * 60 * 60_000),
      use_workers: fingerprint.use_workers ?? true,
      endpoint: fingerprint.endpoint ?? resolveFingerprintEndpoint(effectiveInput),
      sample_interval_ms: clampInt(fingerprint.sample_interval_ms ?? 10_000, 250, 120_000),
      allow_audio_input: fingerprint.allow_audio_input ?? false
    },
    app_events: {
      allowed_event_names: normalizeStringArray(appEvents.allowed_event_names, 64),
      allowed_prop_keys: normalizeStringArray(appEvents.allowed_prop_keys, 64),
      max_events_per_minute: clampInt(appEvents.max_events_per_minute ?? 60, 0, 10_000),
      event_name_prefixes: normalizeStringArray(appEvents.event_name_prefixes, 64),
      event_name_required_prefix:
        typeof appEvents.event_name_required_prefix === "string" && appEvents.event_name_required_prefix.trim().length
          ? appEvents.event_name_required_prefix.trim().slice(0, 64)
          : undefined,
      transform: typeof appEvents.transform === "function" ? appEvents.transform : undefined,
      transform_timeout_ms: clampInt(appEvents.transform_timeout_ms ?? 2, 0, 50)
    },
    multitab: {
      enabled: multitabEnabled,
      lease_ttl_ms: leaseTtlMs,
      renew_interval_ms: renewIntervalMs,
      claim_jitter_ms: claimJitterMs,
      visibility_preference: multitab.visibility_preference ?? true,
      visibility_hysteresis_ms: visibilityHysteresisMs,
      hidden_policy: hiddenPolicy,
      hidden_backoff_multiplier: hiddenBackoffMultiplier,
      allow_non_leader_critical_flush: multitab.allow_non_leader_critical_flush ?? false,
      device_id_sharing: multitab.device_id_sharing ?? true
    },
    identity: {
      storage: identityStorage
    },
    compatibility: {
      degradation_policy: degradationPolicy,
      include_user_agent: compatibility.include_user_agent ?? false,
      revalidate_on_pageshow: compatibility.revalidate_on_pageshow ?? true
    },
    transport: {
      mode: transport.mode ?? "hybrid",
      send_interval_ms: sendInterval,
      max_batch_bytes: maxBatchBytes,
      max_queue_bytes: maxQueueBytes,
      max_queue_age_ms: maxQueueAgeMs,
      retry: {
        max_attempts: clampInt(transport.retry?.max_attempts ?? 3, 0, 10),
        base_delay_ms: clampInt(transport.retry?.base_delay_ms ?? 500, 50, 30_000),
        max_delay_ms: clampInt(transport.retry?.max_delay_ms ?? 10_000, 100, 120_000),
        jitter: transport.retry?.jitter ?? true
      },
      backpressure_policy: transport.backpressure_policy ?? "drop_oldest",
      queue_storage: transport.queue_storage ?? "indexeddb",
      enable_multitab_leader: transport.enable_multitab_leader ?? false
    },
    assessment: {
      endpoint: effectiveInput.assessment?.endpoint ?? assessmentEndpoint,
      timeoutMs: clampInt(effectiveInput.assessment?.timeoutMs ?? 150, 20, 5000),
      cacheTtlMs: clampInt(effectiveInput.assessment?.cacheTtlMs ?? 2000, 0, 60_000)
    },
    diagnostics: {
      enabled: diagnostics.enabled ?? true,
      debug: diagnostics.debug ?? false,
      long_task_monitoring: longTaskMonitoring,
      long_task_warn_ms: longTaskWarnMs,
      persistence: {
        enabled: persistenceEnabled,
        storage: persistenceStorage,
        ttl_ms: persistenceTtlMs,
        max_bytes: persistenceMaxBytes
      }
    },
    extensions: {
      enabled: extensions.enabled ?? false,
      max_modules: clampInt(extensions.max_modules ?? 8, 0, 50),
      max_payload_bytes: clampInt(extensions.max_payload_bytes ?? 8192, 256, 128_000),
      hook_timeout_ms: clampInt(extensions.hook_timeout_ms ?? 4, 0, 50)
    }
  };
}

export function mergeConfig(
  current: ResolvedConfig,
  partial: Partial<KbioConfig>
): { next: ResolvedConfig; ignoredKeys: string[] } {
  const ignoredKeys: string[] = [];
  const next: KbioConfig = {
    app_id: current.app_id,
    api_key: current.api_key,
    endpoint: current.endpoint,
    ...(partial.auto_send !== undefined ? { auto_send: partial.auto_send } : {}),
    ...(partial.send_interval !== undefined ? { send_interval: partial.send_interval } : {}),
    privacy: { ...current.privacy, ...(partial.privacy ?? {}) } as any,
    collectors: { ...current.collectors, ...(partial.collectors ?? {}) } as any,
    fingerprint: { ...current.fingerprint, ...(partial.fingerprint ?? {}) } as any,
    critical_actions: partial.critical_actions ?? current.critical_actions,
    app_events: { ...current.app_events, ...(partial.app_events ?? {}) } as any,
    identity: { ...current.identity, ...(partial.identity ?? {}) } as any,
    compatibility: { ...current.compatibility, ...(partial.compatibility ?? {}) } as any,
    transport: { ...current.transport, ...(partial.transport ?? {}) } as any,
    assessment: { ...current.assessment, ...(partial.assessment ?? {}) } as any,
    diagnostics: { ...current.diagnostics, ...(partial.diagnostics ?? {}) } as any,
    extensions: { ...current.extensions, ...(partial.extensions ?? {}) } as any,
    multitab: { ...current.multitab, ...(partial.multitab ?? {}) } as any
  };

  if (partial.app_id !== undefined) ignoredKeys.push("app_id");
  if (partial.api_key !== undefined) ignoredKeys.push("api_key");
  if (partial.endpoint !== undefined) ignoredKeys.push("endpoint");

  return { next: resolveConfig(next), ignoredKeys };
}

export function mergeInputConfig(base: KbioConfig, partial: Partial<KbioConfig>): KbioConfig {
  if (!partial || typeof partial !== "object") return base;
  return deepMerge(base, partial);
}

function clampInt(value: number, min: number, max: number): number {
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

function normalizeStringArray(value: unknown, maxLen: number): string[] {
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  for (const item of value) {
    if (typeof item !== "string") continue;
    const trimmed = item.trim();
    if (!trimmed) continue;
    if (trimmed.length > maxLen) continue;
    out.push(trimmed);
  }
  return out;
}

function getCurrentPathname(): string {
  try {
    if (typeof window === "undefined") return "";
    return window.location?.pathname ?? "";
  } catch {
    return "";
  }
}

function applyPageConfigs(input: KbioConfig, pagePath: string): KbioConfig {
  const pageConfigs = input.page_configs ?? [];
  if (!pagePath || !pageConfigs.length) return input;

  for (const pc of pageConfigs) {
    const match = pc?.match ?? {};
    if (!matchesPath(pagePath, match)) continue;
    // Page config is not allowed to override credentials/endpoints.
    const override = { ...pc.config };
    delete (override as any).app_id;
    delete (override as any).api_key;
    delete (override as any).endpoint;
    return deepMerge(input, override);
  }
  return input;
}

function matchesPath(
  pagePath: string,
  match: { path_prefix?: string; path_exact?: string; path_regex?: string | RegExp }
): boolean {
  if (!pagePath) return false;
  if (typeof match.path_exact === "string" && match.path_exact.length) {
    return pagePath === match.path_exact;
  }
  if (typeof match.path_prefix === "string" && match.path_prefix.length) {
    if (pagePath.startsWith(match.path_prefix)) return true;
  }
  if (match.path_regex instanceof RegExp) {
    return match.path_regex.test(pagePath);
  }
  if (typeof match.path_regex === "string" && match.path_regex.length) {
    try {
      const re = new RegExp(match.path_regex);
      return re.test(pagePath);
    } catch {
      return false;
    }
  }
  return false;
}

function deepMerge(base: any, override: any): any {
  if (!override || typeof override !== "object") return base;
  const out = Array.isArray(base) ? [...base] : { ...(base ?? {}) };
  for (const [k, v] of Object.entries(override)) {
    if (v && typeof v === "object" && !Array.isArray(v) && typeof out[k] === "object" && out[k] && !Array.isArray(out[k])) {
      out[k] = deepMerge(out[k], v);
    } else {
      out[k] = v;
    }
  }
  return out;
}

function resolveAssessmentEndpoint(input: KbioConfig): string {
  try {
    const u = new URL(input.endpoint);
    u.pathname = "/v1/assessments";
    u.search = "";
    u.hash = "";
    return u.toString();
  } catch {
    // Fallback: relative
    return "/v1/assessments";
  }
}

function resolveFingerprintEndpoint(input: KbioConfig): string {
  try {
    const u = new URL(input.endpoint);
    u.pathname = "/api/v1/fingerprint/collect";
    u.search = "";
    u.hash = "";
    return u.toString();
  } catch {
    return "/api/v1/fingerprint/collect";
  }
}

function normalizeInputAliases(input: KbioConfig): KbioConfig {
  const anyInput = input as any;
  const app_id = typeof anyInput.appId === "string" && !input.app_id ? anyInput.appId : input.app_id;
  const api_key = typeof anyInput.apiKey === "string" && !input.api_key ? anyInput.apiKey : input.api_key;
  const transport = { ...(input.transport ?? {}) };
  if (typeof input.auto_send === "boolean" && transport.mode === undefined) {
    transport.mode = input.auto_send ? "hybrid" : "manual";
  }
  if (typeof input.send_interval === "number" && transport.send_interval_ms === undefined) {
    transport.send_interval_ms = input.send_interval;
  }
  return { ...input, app_id, api_key, transport };
}
