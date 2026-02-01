# US-6: Implement Timing Cross-Validation

**Feature**: Keyboard Behavioral Biometrics Data Collection
**Size**: S
**Phase**: V1
**Dependencies**: US-2

## Description

As a fraud detection system, I need multiple timing sources captured per keystroke (without doing any client-side drift analysis) so that the backend can detect clock drift, tampering, and timing manipulation while preserving high-fidelity behavior signals.

## Acceptance Criteria

- [ ] When `privacy.collection_tier` is `standard` or `extended` and keyboard capture is allowed, the SDK records a `TimingSnapshot` for each keystroke event:
  - `performanceNow` (high-resolution)
  - `eventTimeStamp` (from the DOM event)
  - `dateNow` (Unix ms)
- [ ] When `privacy.collection_tier=minimal`, timing snapshots are omitted.
- [ ] Timing snapshots are stored in a way that preserves ordering relative to the keystroke tuples (index-aligned or timestamp-aligned).
- [ ] The SDK performs **no** drift calculations, anomaly scoring, or filtering on the client.
- [ ] Failures (missing event fields, browser quirks) are handled gracefully (omit snapshot or fields) with bounded diagnostics.

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

### Snapshot Capture

- [ ] **Define `TimingSnapshot` type** (XS) - Matches spec: `{performanceNow, eventTimeStamp, dateNow}`.
- [ ] **Add capture helper** (S) - `buildTimingSnapshot(ev, perfNow, dateNow)` with safe numeric coercion.
- [ ] **Capture `Date.now()` once per event** (XS) - Avoid repeated calls in the hot path.
- [ ] **Capture `performance.now()` once per event** (XS) - Prefer using the same timestamp already used for the keystroke tuple.
- [ ] **Read `event.timeStamp` safely** (S) - Handle 0, undefined, or browser-specific epoch bases.

### Buffering & Flush Integration

- [ ] **Add timing buffer** (S) - Array aligned with the keystroke buffer for the current batch.
- [ ] **Ensure atomic append** (S) - Append tuple + timing snapshot in the same code path to keep indices aligned.
- [ ] **Serialize with payload builder** (S) - Include `telemetry.keyboard.timing` only when enabled/tier allows.
- [ ] **Reset on flush** (XS) - Clear timing buffer together with keystroke buffer.

### Diagnostics & Guardrails

- [ ] **Add counters** (S) - `timing.enabled`, `timing.snapshots_emitted`, `timing.snapshots_omitted`.
- [ ] **Add reason codes** (S) - `missing_event_timestamp`, `non_finite_value`, `tier_disabled`.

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

- **TC-001**: `privacy.collection_tier=standard`; type 5 keys; verify 5 timing snapshots emitted.
- **TC-002**: Verify each snapshot includes finite numbers for `performanceNow` and `dateNow`.
- **TC-003**: Verify timing snapshot indices align with keystroke tuples in the batch.

### Tiers & Suppression

- **TC-010**: `privacy.collection_tier=minimal`; type 5 keys; verify no timing snapshots emitted.
- **TC-011**: Suppressed field (password/redacted/consent denied); verify no snapshots emitted.

### Browser Quirks / Edge Cases

- **TC-020**: `event.timeStamp` is 0 or missing; verify snapshot is omitted or `eventTimeStamp=null` (per implementation) and reason code recorded.
- **TC-021**: `event.timeStamp` is epoch-based (Safari) vs relative (Chrome); verify values are passed through without conversion.
- **TC-022**: Non-finite values encountered; verify they are omitted/clamped and reason code recorded.

### Performance

- **TC-030**: Typing at 120 WPM; verify timing snapshot creation adds negligible overhead and does not allocate large objects.

### Security / Privacy

- **TC-040**: Verify timing payload contains only timestamps (no identifiers, no keystroke content).

### Additional Coverage (Audit)

- **TC-EX-001**: US-6: Implement Timing Cross-Validation works in default configuration without errors.
- **TC-EX-002**: US-6: Implement Timing Cross-Validation works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-6: Implement Timing Cross-Validation produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-6: Implement Timing Cross-Validation throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-6: Implement Timing Cross-Validation stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-6: Implement Timing Cross-Validation (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Treat this story as “capture multiple clocks”, not “validate clocks”. Backend owns all drift and tamper detection.
