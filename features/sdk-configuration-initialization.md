# SDK Configuration & Initialization (Web SDK)

**Status:** Draft  
**Priority:** Critical  
**Owner:** kbio Engineering Team  
**Created:** 2026-01-30  
**Last Updated:** 2026-01-31  

This feature defines the initialization contract for the Web SDK: how integrators configure credentials, privacy/consent behavior, collectors, transport, and diagnostics.

Canonical payload: `features/sdk-data-payload-schema.md` (`schemas/kbio-telemetry-payload.schema.json`).

---

## Overview

### Goals

1. **Fast integration**: minimal “5 line” setup that works safely by default.
2. **Privacy-first defaults**: standard tier, consent gating hooks, URL normalization, redaction support.
3. **Deterministic delivery**: batching, retries, idempotency, and best-effort page-exit flush.
4. **Config safety**: validate inputs, redact secrets from logs, prevent unsafe overrides.

### Non-Goals

- Auto-extracting user identifiers from DOM/JWT/SSO. User identity is explicit via `kbio.identify()` (see `features/session-identity-management.md`).

---

## Public API

```ts
import kbio from "@kbio/web-sdk";

kbio.init(config);
kbio.updateConfig(partialConfig);
kbio.destroy();

kbio.identify({ user_id_hash?, user_handle_hash? });
kbio.clearIdentity();

kbio.flush(); // best-effort immediate send
kbio.getDiagnostics();
```

---

## Configuration Schema (Conceptual)

```ts
interface KbioConfig {
  // Required
  app_id: string;
  api_key: string;
  endpoint: string; // https://... (kbio backend or customer on-prem)

  // Privacy & consent
  privacy?: {
    consent_mode?: "required" | "optional" | "disabled"; // default: required
    collection_tier?: "minimal" | "standard" | "extended"; // default: standard
    respect_privacy_signals?: boolean; // default: true (DNT/GPC)

    // Redaction / suppression
    redaction_selectors?: string[]; // e.g. [".kbio-redact", "[data-kbio-redact='true']"]
    route_redaction?: { path_prefixes?: string[] }; // e.g. ["/payment", "/settings/security"]
  };

  // Collectors
  collectors?: {
    keyboard?: { enabled?: boolean };
    mouse?: { enabled?: boolean; sample_hz?: number };
    device?: { enabled?: boolean };
    network?: { enabled?: boolean };
  };

  // Transmission
  transport?: {
    mode?: "continuous" | "hybrid" | "manual"; // default: hybrid (continuous + critical actions)
    send_interval_ms?: number; // default 10000
    max_batch_bytes?: number; // default 60000
    max_queue_bytes?: number; // default 250000
    retry?: { max_attempts?: number; base_delay_ms?: number; max_delay_ms?: number };
  };

  // Critical actions (single_event sends)
  critical_actions?: Array<{ name: string; selector: string; event?: "click" | "submit" }>;

  // Diagnostics
  diagnostics?: { enabled?: boolean; debug?: boolean };

  // Compatibility / degradation behavior
  compatibility?: {
    degradation_policy?: "collect_minimal" | "collect_standard" | "halt";
  };
}
```

Notes:
- `api_key` is sensitive; never log it; never include it in payload.
- `endpoint` must be first-party (kbio or customer). The SDK must never send telemetry to third-party intel services.

---

## Minimum Config (Safe Default)

```ts
kbio.init({
  app_id: "app_123",
  api_key: "sk_live_...",
  endpoint: "https://kbio.example/telemetry"
});
```

---

## Recommended Config (Production)

```ts
kbio.init({
  app_id: "app_123",
  api_key: "sk_live_...",
  endpoint: "https://kbio.example/telemetry",
  privacy: {
    consent_mode: "required",
    collection_tier: "standard",
    respect_privacy_signals: true,
    redaction_selectors: [".kbio-redact", "[data-kbio-redact='true']"],
    route_redaction: { path_prefixes: ["/payment", "/settings/security"] }
  },
  collectors: {
    keyboard: { enabled: true },
    mouse: { enabled: true, sample_hz: 30 },
    device: { enabled: true },
    network: { enabled: true }
  },
  transport: {
    mode: "hybrid",
    send_interval_ms: 10000,
    max_batch_bytes: 60000,
    retry: { max_attempts: 5, base_delay_ms: 500, max_delay_ms: 15000 }
  },
  critical_actions: [
    { name: "login_attempt", selector: "form#login", event: "submit" }
  ],
  diagnostics: { enabled: true, debug: false },
  compatibility: { degradation_policy: "collect_standard" }
});
```

---

## Validation Rules

1. `app_id`, `api_key`, `endpoint` must be non-empty strings.
2. `endpoint` must be `https://` in production builds (warn if not).
3. `send_interval_ms` must be >= 1000ms (avoid abuse / rate limit triggers).
4. `max_batch_bytes` must be >= 10KB and <= 256KB (hard cap to protect page-exit delivery).
5. Disallow runtime overrides of `app_id`, `api_key`, `endpoint` via per-page configs (security).

Errors (exact messages):
- `kbio: app_id is required and must be a non-empty string`
- `kbio: api_key is required and must be a non-empty string`
- `kbio: endpoint is required and must be a non-empty string`

---

## Integration Points

- Identity: `features/session-identity-management.md`
- Payload schema: `features/sdk-data-payload-schema.md`
- Transport: `features/sdk-transport-batching-retry.md`
- Adaptive sampling/backpressure: `features/sdk-adaptive-sampling-backpressure.md`
- Multi-tab coordination: `features/sdk-multi-tab-coordination.md`
- Privacy controls: `features/privacy-consent-compliance-controls.md`
- Diagnostics: `features/sdk-observability-diagnostics.md`
- Performance budgets: `features/sdk-performance-budget-harness.md`
- Event modes: `features/continuous-authentication-event-modes.md`

---

## Edge Cases

1. **Init called twice**
   - Second call no-ops or merges config (documented behavior); must not double-register listeners.

2. **updateConfig changes tier or consent**
   - Must take effect immediately for future events; buffered data must be dropped if it would violate new policy.

3. **Invalid selector in critical_actions**
   - Must not throw; log diagnostic and skip attaching listener.

4. **Storage blocked**
   - Identity degrades (in-memory device id); collectors continue; diagnostics records.

---

## Test Cases

1. **Secrets never logged**
   - Given: debug enabled
   - When: init
   - Then: api_key is redacted in logs and not present in diagnostics payloads

2. **Consent required blocks capture**
   - Given: consent_mode=required and consent_state=unknown
   - When: typing/mouse activity occurs
   - Then: telemetry modules remain absent; suppression counters increment

3. **URL normalization**
   - Given: page URL has query/hash
   - When: payload built
   - Then: context.page.url strips query/hash by default

---

## Accessibility

- Initialization must not modify event handling or navigation behavior.
- If critical action listeners are configured, they must be passive/observational and must not prevent default form submission unless explicitly requested by the integrator.
