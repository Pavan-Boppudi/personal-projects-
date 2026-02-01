# SDK Custom Events & Extensions (Web SDK)

**Status:** Draft  
**Priority:** Medium  
**Owner:** kbio Engineering Team  
**Created:** 2026-01-31  
**Last Updated:** 2026-01-31  

This feature adds a safe, bounded mechanism for integrators to attach **first-party application events** to kbio telemetry without leaking sensitive data. Events are encoded in the canonical wire payload under `telemetry.app` (see `features/sdk-data-payload-schema.md`).

---

## Overview

### Summary

Provide:

- `kbio.track(name, props?)` for explicit, allowlisted app events
- bounded buffering + batching
- privacy guardrails (PII prevention by policy, not hope)

### Goals

1. **Developer DX**: simple API to attach context (flows, steps, feature flags).
2. **Privacy safety**: default deny sensitive keys/values; support allowlist configuration.
3. **Reliability**: events follow the same transport guarantees as other modules.

### Non-Goals

- Replacing analytics SDKs.
- Capturing page content or user inputs.
- Supporting unbounded event properties or large payloads.

---

## Public API

```ts
kbio.track("login_attempt", { flow: "password", step: 2 });
kbio.track("transfer_submitted", { amount_bucket: "100-500", currency: "USD" });
```

Recommended additions:

```ts
kbio.setEventAllowlist({
  allowed_event_names: ["login_attempt", "signup_attempt", "transfer_submitted"],
  allowed_prop_keys: ["flow", "step", "currency", "amount_bucket"]
});
```

Optional naming policy:

```ts
kbio.init({
  app_id: "...",
  api_key: "...",
  endpoint: "...",
  app_events: {
    event_name_prefixes: ["auth.", "transfer."],
    // or enforce a single prefix:
    // event_name_required_prefix: "auth."
  }
});
```

Optional safe transform hook (runs before allowlist filtering):

```ts
kbio.init({
  app_id: "...",
  api_key: "...",
  endpoint: "...",
  app_events: {
    transform: (name, props) => ({
      name: `${name}.v2`,
      props: {
        amount_bucket: typeof props.amount === "number" && props.amount > 100 ? "high" : "low"
      }
    })
  }
});
```

Optional extension module registration (advanced):

```ts
kbio.init({
  app_id: "...",
  api_key: "...",
  endpoint: "...",
  extensions: { enabled: true }
});

kbio.registerExtension({
  id: "custom.metrics",
  collection_tiers: ["standard", "extended"],
  budgets: { max_payload_bytes: 400, max_hook_time_ms: 5 },
  hooks: {
    buildPayload: () => ({ score_bucket: "low" })
  }
});
```

---

## Wire Format

```json
{
  "telemetry": {
    "app": {
      "events": [
        { "name": "login_attempt", "ts_ms": 1738360000123, "props": { "flow": "password", "step": 2 } }
      ]
    },
    "extensions": {
      "custom.metrics": { "score_bucket": "low" }
    }
  }
}
```

Rules:
- `name`: <= 64 chars, ASCII recommended.
- `props`: shallow object only; string values <= 256 chars.
- If an event fails validation, it is dropped and a diagnostic counter increments.
- Extensions are bounded by per-module and total payload budgets and validated before attach.

---

## Functional Requirements

1. **Allowlist-first**
   - Default policy: allow only `name` and a minimal set of safe props (or require explicit allowlist).
   - Drop unknown keys if allowlist is configured.

2. **PII/Sensitive key denylist (hard)**
   - Drop props containing keys like: `email`, `username`, `password`, `token`, `auth`, `ssn`, `dob`, `address`, `phone`.
   - Drop any value that looks like a full email address (basic regex) unless the customer explicitly overrides (discouraged).

3. **Rate limiting**
   - Max events buffered per minute (default: 60).
   - If exceeded, drop and increment `integrity.dropped_counts.app`.

4. **Consent gating**
   - If consent required and not granted, do not buffer events.

---

## Edge Cases

1. **High-frequency calls**
   - Should not allocate excessively; use ring buffer.

2. **Props with nested objects**
   - Drop nested objects/arrays; keep only primitives.

3. **Page unload**
   - Events flush best-effort with the rest of the payload via transport.

---

## Test Cases

1. **Allowlist enforced**
   - Given: allowlist configured
   - When: track with disallowed prop keys
   - Then: disallowed keys are dropped

2. **PII denylist**
   - Given: props include `email: "a@b.com"`
   - When: track called
   - Then: event dropped; diagnostic increments

3. **Rate limit**
   - Given: >60 track calls in 60s
   - When: buffering
   - Then: drops occur; integrity counter increments

---

## Accessibility

- Custom events must not require DOM instrumentation.
- Integrators should call `kbio.track()` from their application logic; the SDK must not hook or modify user input behavior to derive app events.
