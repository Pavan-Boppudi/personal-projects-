# US-4: Backpressure policies (drop_oldest / drop_newest / halt_collection)

**Feature**: SDK Transport (Batching, Queueing, Retry, Backpressure)
**Size**: M
**Phase**: MVP
**Dependencies**: US-1

## Description

As a product engineer, I want deterministic backpressure behavior when the queue grows too large (bytes/age caps), so the SDK remains unbreakable under offline/flaky networks without unbounded memory growth.

## Acceptance Criteria

- [ ] Queue caps enforced:
  - bytes cap (`max_queue_bytes`)
  - age cap (`max_queue_age_ms`)
- [ ] Backpressure policy applied deterministically:
  - `drop_oldest`: delete oldest until under cap
  - `drop_newest`: reject new enqueue while over cap
  - `halt_collection`: signal collectors/controller to stop buffering
- [ ] Drops are visible via `integrity.dropped_counts` and diagnostics counters
- [ ] Backpressure never crashes the app and never blocks the main thread

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Implement cap checks in QueueStore (M)
  - enforce on enqueue and on periodic maintenance

- [ ] Implement policy actions (M)
  - drop_oldest loop
  - drop_newest rejection path
  - halt_collection signal + diagnostic warning

- [ ] Expose queue pressure metrics (S)
  - utilization %, bytes used, oldest age

- [ ] Integrate with adaptive controller (S)
  - threshold at 80% triggers tier downgrade/pacing recommendations

### Integration & Hardening Additions

- [ ] **Wire config + defaults** (S) - Connect to config, validate inputs, and document defaults.
- [ ] **Diagnostics counters + reason codes** (S) - Add bounded counters and stable reason codes for degraded paths.
- [ ] **Fail-safe wrappers** (S) - Guard external API calls with safe wrappers/timeouts (where applicable).
- [ ] **Privacy/consent gating** (S) - Ensure capture-time suppression and tiering are enforced consistently.
- [ ] **Size/perf budgets** (S) - Ensure bounded memory/queue usage and hot-path work stays minimal.
- [ ] **Test harness coverage** (M) - Add/expand unit + integration tests for happy/error/edge/perf/privacy paths.
- [ ] **Docs + examples** (XS) - Update docs/readme snippets and include an integration example if relevant.
- [ ] **Cross-browser validation** (S) - Verify behavior on Chrome/Firefox/Safari and record known quirks.

## Test Cases

- **TC-001**: drop_oldest removes oldest entries until under cap
- **TC-002**: drop_newest rejects new payload when over cap and increments dropped counter
- **TC-003**: halt_collection stops accepting new enqueues and emits warning
- **TC-004**: age cap removes entries older than max_queue_age_ms
- **TC-005**: pressure metrics reflect utilization accurately

### Additional Coverage (Audit)

- **TC-EX-001**: US-4: Backpressure policies (drop_oldest / drop_newest / halt_collection) works in default configuration without errors.
- **TC-EX-002**: US-4: Backpressure policies (drop_oldest / drop_newest / halt_collection) works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-4: Backpressure policies (drop_oldest / drop_newest / halt_collection) produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-4: Backpressure policies (drop_oldest / drop_newest / halt_collection) throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-4: Backpressure policies (drop_oldest / drop_newest / halt_collection) stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-4: Backpressure policies (drop_oldest / drop_newest / halt_collection) (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).
- **TC-EX-050**: Keyboard-only navigation and default browser behaviors are unaffected (no preventDefault by default).
- **TC-EX-051**: Cross-browser behavior verified on Chrome/Firefox/Safari with graceful fallbacks.
- **TC-EX-060**: US-4: Backpressure policies (drop_oldest / drop_newest / halt_collection) degraded-mode reason codes are stable and documented.
- **TC-EX-061**: US-4: Backpressure policies (drop_oldest / drop_newest / halt_collection) degraded-mode reason codes are stable and documented.
- **TC-EX-062**: US-4: Backpressure policies (drop_oldest / drop_newest / halt_collection) degraded-mode reason codes are stable and documented.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Drops must be explicit; silent data loss breaks auditability.
