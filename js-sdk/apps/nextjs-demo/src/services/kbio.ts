import kbio from "@kbio/web-sdk";
import type { KbioConfig, KbioDiagnostics, IdentifyInput, ConsentSnapshot, KbioHealth } from "@kbio/web-sdk";

const appId = process.env.NEXT_PUBLIC_KBIO_APP_ID ?? "";
const apiKey = process.env.NEXT_PUBLIC_KBIO_API_KEY ?? "";
const endpoint = process.env.NEXT_PUBLIC_KBIO_ENDPOINT ?? "";

const debugEnabled = process.env.NODE_ENV !== "production";

const config: KbioConfig = {
  app_id: appId,
  api_key: apiKey,
  endpoint,
  privacy: {
    consent_mode: "required",
    collection_tier: "standard",
    respect_privacy_signals: true,
    redaction_selectors: [".kbio-redact", "input[type='password']", "[data-kbio-redact]"]
  },
  critical_actions: [
    { name: "login_attempt", selector: "#loginBtn", event: "click" },
    { name: "signup_attempt", selector: "#signupBtn", event: "click" },
    { name: "transfer_funds", selector: "#kbio-transfer-btn", event: "click" }
  ],
  app_events: {
    allowed_event_names: [
      "auth.login",
      "auth.logout",
      "auth.signup",
      "payments.transfer_funds",
      "game.hit",
      "game.miss"
    ],
    allowed_prop_keys: ["method", "amount", "score", "duration_ms"],
    event_name_prefixes: ["auth.", "payments.", "game."],
    max_events_per_minute: 120
  },
  transport: {
    mode: "hybrid",
    send_interval_ms: 8000,
    enable_multitab_leader: true,
    queue_storage: "indexeddb",
    backpressure_policy: "drop_oldest",
    retry: {
      max_attempts: 3,
      base_delay_ms: 500,
      max_delay_ms: 10_000,
      jitter: true
    }
  },
  multitab: {
    enabled: true,
    visibility_preference: true,
    hidden_policy: "backoff",
    allow_non_leader_critical_flush: true,
    device_id_sharing: true
  },
  diagnostics: {
    enabled: true,
    debug: debugEnabled,
    long_task_monitoring: debugEnabled,
    long_task_warn_ms: 200,
    persistence: {
      enabled: true,
      storage: "session",
      ttl_ms: 5 * 60_000,
      max_bytes: 4096
    }
  }
};

let initialized = false;

export function initKbio(): void {
  if (!appId || !apiKey || !endpoint) return;
  if (initialized) return;
  kbio.init(config);
  initialized = true;
}

export function destroyKbio(): void {
  if (!initialized) return;
  kbio.destroy();
  initialized = false;
}

export function isKbioInitialized(): boolean {
  return initialized;
}

export function getKbioConfigStatus(): { ready: boolean; missing: string[] } {
  const missing: string[] = [];
  if (!appId) missing.push("NEXT_PUBLIC_KBIO_APP_ID");
  if (!apiKey) missing.push("NEXT_PUBLIC_KBIO_API_KEY");
  if (!endpoint) missing.push("NEXT_PUBLIC_KBIO_ENDPOINT");
  return { ready: missing.length === 0, missing };
}

export function getKbioStreamUrl(): string | null {
  const envStream = process.env.NEXT_PUBLIC_KBIO_STREAM ?? "";
  if (envStream) return envStream;
  if (!endpoint) return null;
  try {
    const url = new URL(endpoint);
    url.pathname = "/stream";
    url.search = "";
    url.hash = "";
    return url.toString();
  } catch {
    return null;
  }
}

export function getKbioBackendOrigin(): string | null {
  if (!endpoint) return null;
  try {
    return new URL(endpoint).origin;
  } catch {
    return null;
  }
}

export function getKbioDiagnosticsSafe(): KbioDiagnostics | null {
  if (!initialized) return null;
  try {
    return kbio.getDiagnostics();
  } catch {
    return null;
  }
}

export function getKbioIdentitySafe(): {
  device_id: string;
  session_id: string;
  session_pulse: number;
  user?: IdentifyInput;
} | null {
  if (!initialized) return null;
  try {
    return kbio.getIdentity();
  } catch {
    return null;
  }
}

export function getKbioConsentSafe(): ConsentSnapshot | null {
  if (!initialized) return null;
  try {
    return kbio.getConsent();
  } catch {
    return null;
  }
}

export function getKbioHealthSafe(): KbioHealth | null {
  if (!initialized) return null;
  try {
    return kbio.health();
  } catch {
    return null;
  }
}

export function hashIdentifier(value: string): string {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `h_${(hash >>> 0).toString(16)}`;
}

export { kbio, config as kbioConfig };
