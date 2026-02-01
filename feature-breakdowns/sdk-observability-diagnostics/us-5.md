# US-5: Counters for module activity and suppression

**Feature**: SDK Observability and Diagnostics
**Size**: M
**Phase**: MVP
**Dependencies**: Privacy + collectors

## Description

As an integrator, I want clear counters for “what is happening” (captured, suppressed, dropped, emitted) so I can quickly determine whether missing telemetry is due to consent, redaction, missing APIs, or transport failures.

## Acceptance Criteria

- [ ] Diagnostics includes a stable, bounded `counters` map with canonical keys.
- [ ] Counters cover both activity and suppression, at minimum:
  - `keyboard.events_captured`, `keyboard.events_suppressed`
  - `mouse.gestures_captured`, `mouse.gestures_suppressed`
  - `app.events_accepted`, `app.events_dropped`
  - `integrity.dropped_counts.*` (per module)
  - `privacy.suppressed.consent_denied`, `privacy.suppressed.redacted`, etc.
- [ ] Counters are numeric and do not contain PII or raw content.
- [ ] Counter semantics are documented (lifetime: since init vs per-window; reset behavior).
- [ ] Counters update deterministically and do not grow unbounded in key cardinality.

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

### Canonical Counter Catalog

- [ ] **Define allowed counter keys** (S) - Fixed allowlist to prevent unbounded key growth.
- [ ] **Document reset semantics** (XS) - “Since SDK init” by default; optional “since last flush” via snapshot diff.

### Collector Integration

- [ ] **Keyboard counters** (S) - Increment on buffered events; increment suppressed on capture-time suppression.
- [ ] **Mouse counters** (S) - Increment on gestures emitted; increment suppressed on redaction/consent blocks.
- [ ] **Custom events counters** (S) - Accepted vs dropped (allowlist/PII/budget).

### Privacy Manager Integration

- [ ] **Suppression reason counters** (S) - By reason code (consent denied/unknown, redacted element/route, password field).

### Exposure

- [ ] **Expose via `getDiagnostics()`** (S) - Include `counters` and a small `collector_status` map.

### Integration & Hardening Additions

- [ ] **Wire config + defaults** (S) - Connect to config, validate inputs, and document defaults.
- [ ] **Diagnostics counters + reason codes** (S) - Add bounded counters and stable reason codes for degraded paths.
- [ ] **Fail-safe wrappers** (S) - Guard external API calls with safe wrappers/timeouts (where applicable).
- [ ] **Privacy/consent gating** (S) - Ensure capture-time suppression and tiering are enforced consistently.
- [ ] **Size/perf budgets** (S) - Ensure bounded memory/queue usage and hot-path work stays minimal.
- [ ] **Test harness coverage** (M) - Add/expand unit + integration tests for happy/error/edge/perf/privacy paths.
- [ ] **Docs + examples** (XS) - Update docs/readme snippets and include an integration example if relevant.

## Test Cases

### Accuracy

- **TC-001**: Capture 10 keyboard events; verify `keyboard.events_captured=10`.
- **TC-002**: Suppress capture via redaction; verify `keyboard.events_suppressed` increments.
- **TC-003**: Emit 3 mouse gestures; verify `mouse.gestures_captured=3`.

### Suppression Reasons

- **TC-010**: Consent denied; verify `privacy.suppressed.consent_denied` increments and module suppressed counters increment.
- **TC-011**: Password field; verify `privacy.suppressed.password_field` increments.

### Boundedness

- **TC-020**: Attempt to record a counter with unknown key; verify it is rejected/ignored and does not create new keys.

### Privacy

- **TC-030**: Verify counters contain only numbers and never include raw strings or content.

### Additional Coverage (Audit)

- **TC-EX-001**: US-5: Counters for module activity and suppression works in default configuration without errors.
- **TC-EX-002**: US-5: Counters for module activity and suppression works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-5: Counters for module activity and suppression produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-5: Counters for module activity and suppression throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-5: Counters for module activity and suppression stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-5: Counters for module activity and suppression (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).
- **TC-EX-050**: Keyboard-only navigation and default browser behaviors are unaffected (no preventDefault by default).
- **TC-EX-051**: Cross-browser behavior verified on Chrome/Firefox/Safari with graceful fallbacks.
- **TC-EX-060**: US-5: Counters for module activity and suppression degraded-mode reason codes are stable and documented.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Counters are the “first look” tool for integrators. Keep names stable and semantics simple.
