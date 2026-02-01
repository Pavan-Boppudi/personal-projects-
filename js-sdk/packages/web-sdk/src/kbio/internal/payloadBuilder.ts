import { SCHEMA_VERSION, SDK_NAME, SDK_VERSION } from "../constants";
import type { ResolvedConfig } from "./config";
import type { IdentityManager } from "./identityManager";
import type { PrivacyManager } from "./privacyManager";
import type { CapabilitySnapshot } from "./capabilities";
import type { MissingSignal } from "./missingSignals";
import { nowIso } from "./time";
import { getNormalizedPageUrl } from "./url";
import { uuidV4 } from "./uuid";

export function buildPayload(input: {
  config: ResolvedConfig;
  instanceId: string;
  identity: IdentityManager;
  privacy: PrivacyManager;
  mode: "continuous" | "single_event";
  action?: string;
  action_timestamp_ms?: number;
  collection_window: { start_ms: number; end_ms: number };
  collection_duration_ms?: number;
  page_loaded_at_ms: number;
  telemetry: Record<string, unknown>;
  capabilities?: CapabilitySnapshot;
  missing_signals?: MissingSignal[];
  include_user_agent?: boolean;
  diagnostics?: Record<string, unknown>;
  integrity?: Record<string, unknown>;
  transport?: Record<string, unknown>;
}): { payloadId: string; payload: Record<string, unknown> } {
  const payloadId = uuidV4();
  const pulse = input.identity.nextPulse();

  const identity = input.identity.getSnapshot();
  const privacy = input.privacy.getPrivacyBlock();

  const payload: Record<string, unknown> = {
    schema_version: SCHEMA_VERSION,
    payload_id: payloadId,
    app_id: input.config.app_id,
    sdk: {
      name: SDK_NAME,
      version: SDK_VERSION,
      instance_id: input.instanceId
    },
    created_at: nowIso(),
    mode: input.mode,
    collection_window: input.collection_window,
    collection_duration_ms:
      typeof input.collection_duration_ms === "number" ? Math.max(0, Math.floor(input.collection_duration_ms)) : undefined,
    identity: {
      device_id: identity.device_id,
      session_id: identity.session_id,
      session_pulse: pulse,
      ...(identity.user ? { user: identity.user } : {})
    },
    context: {
      page: {
        url: getNormalizedPageUrl({ allowQueryKeys: input.privacy.getUrlQueryAllowlist() }),
        title: typeof document !== "undefined" ? document.title : undefined,
        referrer: typeof document !== "undefined" ? document.referrer : undefined,
        loaded_at: input.page_loaded_at_ms
      },
      locale: typeof navigator !== "undefined" ? navigator.language : undefined,
      timezone:
        typeof Intl !== "undefined" && typeof Intl.DateTimeFormat === "function"
          ? Intl.DateTimeFormat().resolvedOptions().timeZone
          : undefined,
      user_agent: input.include_user_agent && typeof navigator !== "undefined" ? navigator.userAgent : undefined
    },
    privacy: {
      consent_state: privacy.consent_state,
      consent_source: privacy.consent_source,
      consent_updated_at: privacy.consent_updated_at,
      collection_tier: privacy.collection_tier,
      respect_privacy_signals: privacy.respect_privacy_signals,
      privacy_signals: privacy.privacy_signals,
      suppression: privacy.suppression
    },
    capabilities: input.capabilities ?? {},
    telemetry: input.telemetry
  };

  if (input.action) payload.action = input.action;
  if (typeof input.action_timestamp_ms === "number") payload.action_timestamp_ms = input.action_timestamp_ms;
  if (input.transport) payload.transport = input.transport;
  if (input.missing_signals) payload.missing_signals = input.missing_signals;
  if (input.diagnostics) payload.diagnostics = input.diagnostics;
  if (input.integrity) payload.integrity = input.integrity;

  return { payloadId, payload };
}
