# US-6: Transport counters and last error

**Feature**: SDK Observability and Diagnostics
**Size**: S
**Phase**: MVP
**Dependencies**: Transport

## Description

As an integrator, I want transport-level diagnostics (queue depth, sent/failed counts, last error code/status) so I can distinguish “collection works but delivery fails” from “nothing is being collected”.

## Acceptance Criteria

- [ ] Diagnostics includes transport counters:
  - `payloads_queued`, `payloads_sent`, `payloads_failed`, `retries`
  - current `queue_depth` and (optional) `queue_bytes`
- [ ] Diagnostics includes a sanitized `last_error` with stable code and bounded message.
- [ ] Diagnostics includes last known delivery metadata: `last_http_status`, `last_latency_ms`, `last_sent_at`.
- [ ] No secrets are stored (no Authorization header, no payload bodies, no full URLs with query).

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

### Counters

- [ ] **Increment queued/sent/failed** (S) - Hook into queue and transport send results.
- [ ] **Track retries** (S) - Increment on each retry attempt.

### Queue Utilization

- [ ] **Expose queue depth** (S) - Count of queued payloads.
- [ ] **Expose queue bytes (optional)** (S) - Sum of byte sizes if available.

### Last Error & Metadata

- [ ] **Sanitize last error** (M) - Code buckets: `NETWORK_TIMEOUT`, `HTTP_401`, `CORS_BLOCKED`, etc.
- [ ] **Record last delivery meta** (S) - status, latency, timestamps; omit endpoint URL.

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

- **TC-001**: Queue 1 payload; verify `payloads_queued=1` and `queue_depth=1`.
- **TC-002**: Successful send; verify `payloads_sent` increments and `queue_depth` decreases.

### Failures

- **TC-010**: Network timeout; verify `payloads_failed` increments and `last_error.code=NETWORK_TIMEOUT`.
- **TC-011**: HTTP 401; verify `last_http_status=401` and error code sanitized to `HTTP_401`.

### Privacy

- **TC-020**: Verify last_error and transport diagnostics include no auth tokens and no payload body.

### Additional Coverage (Audit)

- **TC-EX-001**: US-6: Transport counters and last error works in default configuration without errors.
- **TC-EX-002**: US-6: Transport counters and last error works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-6: Transport counters and last error produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-6: Transport counters and last error throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-6: Transport counters and last error stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-6: Transport counters and last error (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).
- **TC-EX-050**: Keyboard-only navigation and default browser behaviors are unaffected (no preventDefault by default).
- **TC-EX-051**: Cross-browser behavior verified on Chrome/Firefox/Safari with graceful fallbacks.
- **TC-EX-060**: US-6: Transport counters and last error degraded-mode reason codes are stable and documented.
- **TC-EX-061**: US-6: Transport counters and last error degraded-mode reason codes are stable and documented.
- **TC-EX-062**: US-6: Transport counters and last error degraded-mode reason codes are stable and documented.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Transport diagnostics should answer: “Are payloads being queued?”, “Are they being delivered?”, “What failed last?”
