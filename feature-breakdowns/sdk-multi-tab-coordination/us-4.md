# US-4: Device id assistance across tabs

**Feature**: SDK Multi-Tab Coordination
**Size**: M
**Phase**: MVP
**Dependencies**: Identity

## Description

As an SDK maintainer, I want best-effort device_id assistance across tabs so that tabs that cannot access storage (private mode, blocked storage) can still attach a stable `identity.device_id` when another tab on the same origin can provide it, without sharing user identity and without introducing new privacy risks.

## Acceptance Criteria

- [ ] Device ID sharing is best-effort and same-origin only; it never crosses origins.
- [ ] Only `identity.device_id` may be shared; no user identity (`identity.user`) is broadcast or inferred.
- [ ] If a tab cannot read/write storage but BroadcastChannel is available, it can request `device_id` from a peer tab.
- [ ] Provider tab responds with `device_id` only (bounded), and receiver uses it only for payload identity.
- [ ] If coordination is unavailable, receiver generates a tab-local device_id and records diagnostics indicating degraded identity continuity.
- [ ] All message handling is safe-wrapped; failures do not crash the host app and are visible in diagnostics.

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

### Message Protocol

- [ ] **Define message types** (S) - `device_id_request`, `device_id_response`, include `from_instance_id` for correlation.
- [ ] **Add request throttling** (S) - Only request at init and on explicit retry; no busy-loop.

### Provider Behavior

- [ ] **Determine provider eligibility** (S) - Tab has a valid device_id and a functioning channel.
- [ ] **Respond with device_id only** (S) - No additional identity fields; bounded payload size.

### Receiver Behavior

- [ ] **Request device_id on init** (S) - If storage blocked and coordination enabled.
- [ ] **Validate received device_id** (S) - Format/length checks; ignore invalid responses.
- [ ] **Persist in-memory only** (S) - Use received device_id for this tab session; do not attempt cross-tab persistence if storage blocked.

### Diagnostics

- [ ] **Counters** (S) - `multitab.device_id_requested`, `multitab.device_id_received`, `multitab.device_id_invalid`.
- [ ] **Reason codes** (S) - `DEVICE_ID_COORD_UNAVAILABLE`, `DEVICE_ID_PROVIDER_MISSING`, `DEVICE_ID_STORAGE_BLOCKED`.

### Integration & Hardening Additions

- [ ] **Wire config + defaults** (S) - Connect to config, validate inputs, and document defaults.
- [ ] **Diagnostics counters + reason codes** (S) - Add bounded counters and stable reason codes for degraded paths.
- [ ] **Fail-safe wrappers** (S) - Guard external API calls with safe wrappers/timeouts (where applicable).
- [ ] **Privacy/consent gating** (S) - Ensure capture-time suppression and tiering are enforced consistently.
- [ ] **Size/perf budgets** (S) - Ensure bounded memory/queue usage and hot-path work stays minimal.
- [ ] **Test harness coverage** (M) - Add/expand unit + integration tests for happy/error/edge/perf/privacy paths.
- [ ] **Docs + examples** (XS) - Update docs/readme snippets and include an integration example if relevant.

## Test Cases

### Happy Path

- **TC-001**: Tab A has storage and a stable device_id; Tab B has storage blocked but BroadcastChannel available; Tab B requests and receives device_id.
- **TC-002**: Tab B payloads include the received `identity.device_id`.

### Privacy / Non-sharing

- **TC-010**: Tab A has `identity.user` set; verify Tab B does not receive any user fields and does not include them in its payloads.

### Fallbacks

- **TC-020**: BroadcastChannel unavailable; Tab B generates tab-local device_id and records `DEVICE_ID_COORD_UNAVAILABLE`.
- **TC-021**: Provider receives request but has no device_id yet; verify it does not fabricate and receiver records `DEVICE_ID_PROVIDER_MISSING`.

### Robustness

- **TC-030**: Malformed response payload; verify receiver ignores and increments `multitab.device_id_invalid`.

### Additional Coverage (Audit)

- **TC-EX-001**: US-4: Device id assistance across tabs works in default configuration without errors.
- **TC-EX-002**: US-4: Device id assistance across tabs works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-4: Device id assistance across tabs produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-4: Device id assistance across tabs throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-4: Device id assistance across tabs stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-4: Device id assistance across tabs (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).
- **TC-EX-050**: Keyboard-only navigation and default browser behaviors are unaffected (no preventDefault by default).
- **TC-EX-051**: Cross-browser behavior verified on Chrome/Firefox/Safari with graceful fallbacks.
- **TC-EX-060**: US-4: Device id assistance across tabs degraded-mode reason codes are stable and documented.
- **TC-EX-061**: US-4: Device id assistance across tabs degraded-mode reason codes are stable and documented.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Device_id assistance is intended to reduce identity fragmentation in restricted environments; it must remain strictly scoped and privacy-safe.
