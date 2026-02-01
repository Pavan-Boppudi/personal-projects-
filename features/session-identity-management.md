# Session & Identity Management (Web SDK)

**Status:** Draft  
**Priority:** Critical  
**Owner:** kbio Engineering Team  
**Created:** 2026-01-30  
**Last Updated:** 2026-01-31  

This feature defines how the Web SDK produces stable, privacy-safe identifiers used by all collectors and by the canonical wire payload (`features/sdk-data-payload-schema.md`, `schemas/kbio-telemetry-payload.schema.json`).

---

## Overview

### Summary

The SDK maintains:

- A **device id** (`identity.device_id`) that is best-effort persistent across sessions (storage-permitting)
- A **session id** (`identity.session_id`) scoped to the current tab/page lifetime
- A monotonic **session pulse** (`identity.session_pulse`) incremented on every payload build/send
- Optional **user hashes** (`identity.user.*`) provided explicitly by the integrating application (never auto-extracted)

### Problem Statement

Telemetry without consistent identity context cannot be safely correlated:

- Risk engines need a stable linkage across page loads (device id) and within a tab (session id + pulse ordering)
- Integrators need deterministic behavior across multi-tab/multi-page apps
- Privacy requirements prohibit the SDK from “discovering” or scraping user identifiers from the DOM or storage

### Goals

1. **Privacy-first identity**:
   - The SDK never reads DOM input values to “find” user ids.
   - The SDK never scans cookies/localStorage/sessionStorage for JWTs or identifiers.
   - User identity is opt-in and explicitly set via SDK API.

2. **Reliable correlation primitives**:
   - `device_id` is stable when storage is available; otherwise it degrades to an in-memory id.
   - `session_id` is unique per tab and resets on hard reload/new tab.
   - `session_pulse` increments once per payload and enables ordering + gap detection on the backend.

3. **Fail-secure semantics**:
   - If identity storage is blocked or throws, the SDK continues in degraded mode and reports it via `capabilities`/`diagnostics` (no silent failure).

### Non-Goals

- Authentication/authorization (the SDK is not an auth system).
- Extracting/inferring usernames/emails/phone numbers from DOM, JWTs, SSO, or storage.
- Cross-site identity stitching (no third-party cookies, no trackers).

---

## User Stories

1. **As a developer**, I want stable ids (device/session/pulse) to be attached to every payload automatically, so I don’t have to manage correlation across modules.
2. **As a privacy officer**, I want the SDK to never scrape identifiers from the DOM or auth tokens, so integration is defensible under GDPR/CCPA.
3. **As a fraud analyst**, I want monotonic ordering and gap detection within a session, so I can reason about telemetry integrity.

---

## Functional Requirements

### FR1: Device ID Lifecycle

- **Generation**: On first init, generate `device_id` as UUIDv4.
- **Persistence** (best-effort):
  - Primary: localStorage key `kbio_device_id`
  - Backup: IndexedDB record `kbio.device_id`
  - Optional (explicit): first-party cookie key `kbio_device_id` (off by default; only if customer enables it for their legal context)
- **Read strategy**: Prefer localStorage; if missing, attempt IndexedDB; if still missing, generate new id and persist where possible.
- **Degraded mode**: If storage APIs are blocked/throw, keep an in-memory `device_id` for the page lifetime and mark storage capability as blocked.

Constraints:
- Must never block page interactivity; IndexedDB reads are async.
- Must never trigger permission prompts.

### FR2: Session ID Lifecycle

- Generate `session_id` as UUIDv4 once per tab lifetime.
- Persist in-memory; optionally mirror to sessionStorage key `kbio_session_id` (best-effort).
- Reset when:
  - Tab is closed
  - Hard reload occurs
  - `kbio.reset()` is called

### FR3: Session Pulse

- Initialize `session_pulse = 0` at session start.
- Increment by exactly 1 each time a payload is built for transmission (continuous or single-event mode).
- On overflow (>= `Number.MAX_SAFE_INTEGER`), reset to 0 and emit a diagnostic warning.

### FR4: Explicit User Identity (Hashed)

The SDK supports optional user linkage via a dedicated API. This is the only supported mechanism.

```ts
kbio.identify({
  user_id_hash: "sha256:<hex>",
  user_handle_hash: "sha256:<hex>"
});
```

Rules:
- `identify()` is safe to call multiple times; latest values replace previous values for subsequent payloads.
- The SDK never accepts or transmits raw emails/usernames by default.
- Recommended: compute `user_*_hash` server-side (HMAC or salted hash) and pass to the SDK.
- On logout or user switch, integrator must call:

```ts
kbio.clearIdentity(); // clears identity.user only (device/session stay)
```

### FR5: Multi-Tab Behavior

Default: each tab has its own `session_id` and pulse.

Optional (recommended) multi-tab coordination:
- Use `BroadcastChannel("kbio")` when available to:
  - Share `device_id` if one tab had storage access and another did not.
  - Prevent multiple tabs from flushing the transmit queue simultaneously (leader election).
- Never share user identity across tabs unless the integrator calls `identify()` in each tab (application-level decision).

---

## Technical Implementation

### Data Model (Wire)

Identity is embedded in every payload:

```json
{
  "identity": {
    "device_id": "dev_...",
    "session_id": "sess_...",
    "session_pulse": 12,
    "user": {
      "user_id_hash": "sha256:0123...abcd",
      "user_handle_hash": "sha256:abcd...0123"
    }
  }
}
```

Note: `identity.user` is omitted when not set.

### Suggested SDK Surface

```ts
kbio.init({ app_id, api_key, endpoint, privacy, transport, diagnostics });

kbio.identify({ user_id_hash?, user_handle_hash? });
kbio.clearIdentity();
kbio.reset(); // clears session + buffers; device_id persistence remains best-effort

kbio.getIdentity(); // returns current identity context (no secrets)
```

### Storage Error Handling

All storage operations must be wrapped in try/catch and must update:

- `capabilities.storage.{local_storage,indexed_db,cookies}.reason`
- `diagnostics.last_error` (privacy-safe)

Recommended reason strings:
- `blocked`
- `threw`
- `unavailable`

---

## Edge Cases & Error Scenarios

1. **Safari private mode / ITP blocks storage**:
   - Behavior: generate in-memory device id; continue collecting; mark capabilities as blocked.
   - Error: no user-visible error unless `debug` is enabled.

2. **User switches accounts in same tab**:
   - Behavior: integrator calls `clearIdentity()` then `identify()`; subsequent payloads contain new hashes.
   - Requirement: collectors must not cache identity.user separately; always read from IdentityManager.

3. **Clock skew / system time changes**:
   - Behavior: does not affect `session_pulse` ordering; created_at stays ISO; module timestamps rely on monotonic `performance.now()` where relevant.

4. **Multiple tabs flushing at once** (optional coordination enabled):
   - Behavior: leader election; non-leaders back off and keep queue.

5. **Pulse gaps due to dropped payload**:
   - Behavior: backend observes missing pulse; SDK does not attempt to “repair” ordering.

---

## Test Cases

### Unit

1. **Device ID persisted to localStorage when available**
   - Given: localStorage writable
   - When: init
   - Then: `kbio_device_id` exists and is UUIDv4

2. **Fallback to IndexedDB**
   - Given: localStorage unavailable; IndexedDB available
   - When: init twice
   - Then: second init returns same device id

3. **Degraded mode when storage throws**
   - Given: storage APIs throw
   - When: init
   - Then: device id is generated in-memory; capabilities.storage.reason populated

4. **Session id resets on reset**
   - Given: init -> getIdentity().session_id
   - When: kbio.reset()
   - Then: session_id changes and session_pulse returns to 0

5. **Pulse increments exactly once per payload build**
   - Given: pulse=0
   - When: build/send 3 payloads
   - Then: pulses are 1,2,3

### Integration

1. **identify() attaches hashes to subsequent payloads**
   - Given: init; no identity.user
   - When: identify({ user_id_hash })
   - Then: payload identity.user.user_id_hash present

2. **clearIdentity() removes identity.user**
   - Given: identify set
   - When: clearIdentity()
   - Then: payload identity.user omitted

3. **No DOM scraping regression**
   - Given: a page with username/email inputs and JWTs in storage
   - When: init without calling identify()
   - Then: payload contains no user hashes; no DOM queries performed by SDK

---

## Security & Privacy

- The SDK must treat the browser as untrusted: user identity is explicitly provided, and secrets must not be embedded in identity fields.
- Never include raw PII by default; prefer hashed identifiers.
- Never attempt to infer public IP/geolocation client-side.

---

## Monitoring & Observability

Recommended diagnostics counters:
- `identity.device_id_source`: `"local_storage" | "indexed_db" | "memory"`
- `identity.storage_failures`: number
- `identity.identify_calls`: number
- `identity.clear_identity_calls`: number

Expose via `kbio.getDiagnostics()` and/or include in `diagnostics` payload block.

