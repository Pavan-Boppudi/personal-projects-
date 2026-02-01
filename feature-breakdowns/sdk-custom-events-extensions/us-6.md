# US-6: Page unload behavior (best-effort flush)

**Feature**: SDK Custom Events & Extensions
**Size**: S
**Phase**: MVP
**Dependencies**: Transport

## Description

As a developer, I want buffered custom app events to flush best-effort on `pagehide`/`visibilitychange` along with other telemetry, so critical app context isn’t lost on navigation or tab close.

## Acceptance Criteria

- [ ] On `pagehide` (and/or `visibilitychange` to hidden), recent app events are included in the exit payload best-effort
- [ ] Exit behavior never blocks unload; it uses transport’s beacon/keepalive strategy
- [ ] Exit behavior respects payload size caps; app events may be dropped (with counters) if necessary
- [ ] Consent gating still applies on exit (do not flush app events when blocked)
- [ ] No raw props are logged during exit flush failures

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Ensure app events are part of PayloadBuilder output (S)
  - AppEventManager exposes “drain to payload” method used during flush/build

- [ ] Integrate with transport exit hooks (M)
  - On pagehide, transport asks modules for final buffers (including app events)
  - Prefer sending a compact payload rather than flushing an entire backlog

- [ ] Enforce size caps for app events (S)
  - Drop oldest/newest app events when payload near cap (policy documented)
  - Increment `integrity.dropped_counts.app`

- [ ] Add diagnostics for exit flush (S)
  - counters: `app_events.exit_flush_attempted`, `app_events.exit_flush_included`, `app_events.exit_flush_dropped`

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

### Happy Path

- **TC-001**: pagehide triggers exit flush including last N app events
- **TC-002**: visibilitychange(hidden) triggers exit flush (if implemented)

### Error Cases

- **TC-010**: sendBeacon unavailable => keepalive fetch path used; no crash
- **TC-011**: keepalive send fails => events remain queued/buffered per transport policy; no crash

### Edge Cases

- **TC-020**: payload near size cap => app events dropped deterministically and counter increments
- **TC-021**: consent denied before pagehide => app events not included; CONSENT_DENIED counters increment
- **TC-022**: BFCache restore does not duplicate exit listeners (integration)

### Security/Privacy Tests

- **TC-040**: Exit flush does not log props or payload bodies

### Additional Coverage (Audit)

- **TC-EX-001**: US-6: Page unload behavior (best-effort flush) works in default configuration without errors.
- **TC-EX-002**: US-6: Page unload behavior (best-effort flush) works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-6: Page unload behavior (best-effort flush) produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-6: Page unload behavior (best-effort flush) throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-6: Page unload behavior (best-effort flush) stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-6: Page unload behavior (best-effort flush) (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).
- **TC-EX-050**: Keyboard-only navigation and default browser behaviors are unaffected (no preventDefault by default).
- **TC-EX-051**: Cross-browser behavior verified on Chrome/Firefox/Safari with graceful fallbacks.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Treat exit flush as best-effort; correctness must not depend on it.
