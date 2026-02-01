# US-8: Transport metadata block

**Feature**: SDK Telemetry Payload Schema (Wire Format)
**Size**: S
**Phase**: V1
**Dependencies**: Transport

## Description

As a reliability engineer, I want optional `transport` metadata in the payload so delivery behavior can be debugged (attempts, latency, method used) without impacting scoring logic or leaking sensitive URLs/headers.

## Acceptance Criteria

- [ ] `transport` block is optional and enabled via config (debug/staging recommended).
- [ ] When present, it matches the spec fields: `attempt`, `queued_at`, `sent_at`, `latency_ms`, `http_status`, `used_send_beacon`, `used_fetch_keepalive`.
- [ ] Transport metadata does not include:
  - request headers (e.g., Authorization)
  - full URLs with query strings
  - payload bodies or raw errors with sensitive strings
- [ ] Transport metadata does not affect backend scoring (debug-only).

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

### Data Capture

- [ ] **Record attempt number** (XS) - Increment per retry for the queued payload.
- [ ] **Record queued_at/sent_at** (S) - ISO-8601 UTC timestamps.
- [ ] **Compute latency_ms** (S) - sent_at - queued_at or measured request latency.
- [ ] **Record HTTP status** (XS) - Last response status (if available).
- [ ] **Record delivery method** (S) - sendBeacon vs fetch keepalive flags.

### Safety / Privacy

- [ ] **Sanitize errors** (S) - Only store error code buckets, not full messages by default.
- [ ] **Keep block bounded** (XS) - No arrays; fixed keys only.

### Integration & Hardening Additions

- [ ] **Wire config + defaults** (S) - Connect to config, validate inputs, and document defaults.
- [ ] **Diagnostics counters + reason codes** (S) - Add bounded counters and stable reason codes for degraded paths.
- [ ] **Fail-safe wrappers** (S) - Guard external API calls with safe wrappers/timeouts (where applicable).
- [ ] **Privacy/consent gating** (S) - Ensure capture-time suppression and tiering are enforced consistently.
- [ ] **Size/perf budgets** (S) - Ensure bounded memory/queue usage and hot-path work stays minimal.
- [ ] **Test harness coverage** (M) - Add/expand unit + integration tests for happy/error/edge/perf/privacy paths.
- [ ] **Docs + examples** (XS) - Update docs/readme snippets and include an integration example if relevant.

## Test Cases

### Presence/Correctness

- **TC-001**: Transport metadata enabled; successful send; verify `transport` block fields present and well-formed.
- **TC-002**: Retry occurs; verify `transport.attempt` reflects retries (per design) without leaking headers.
- **TC-003**: Send via sendBeacon on unload; verify `used_send_beacon=true`.

### Privacy

- **TC-010**: Verify transport block contains no Authorization header, no endpoint URL with query, and no payload body.

### Additional Coverage (Audit)

- **TC-EX-001**: US-8: Transport metadata block works in default configuration without errors.
- **TC-EX-002**: US-8: Transport metadata block works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-8: Transport metadata block produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-8: Transport metadata block throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-8: Transport metadata block stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-8: Transport metadata block (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).
- **TC-EX-050**: Keyboard-only navigation and default browser behaviors are unaffected (no preventDefault by default).
- **TC-EX-051**: Cross-browser behavior verified on Chrome/Firefox/Safari with graceful fallbacks.
- **TC-EX-060**: US-8: Transport metadata block degraded-mode reason codes are stable and documented.
- **TC-EX-061**: US-8: Transport metadata block degraded-mode reason codes are stable and documented.
- **TC-EX-062**: US-8: Transport metadata block degraded-mode reason codes are stable and documented.
- **TC-EX-063**: US-8: Transport metadata block degraded-mode reason codes are stable and documented.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Transport metadata is for delivery/debuggability only; keep it optional and privacy-safe.
