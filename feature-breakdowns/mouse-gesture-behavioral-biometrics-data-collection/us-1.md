# US-1: Capture pointer/touch events and normalize input stream

**Feature**: Mouse/Pointer Gesture Biometrics Data Collection
**Size**: M
**Phase**: MVP
**Dependencies**: Privacy + Capabilities

## Description

As an SDK maintainer, I want to capture pointer/mouse/touch events and normalize them into a single internal stream, so gesture processing is consistent across browsers and device types.

## Acceptance Criteria

- [ ] Uses Pointer Events when available; falls back to mouse/touch when not
- [ ] Uses passive listeners to avoid scroll jank
- [ ] Does not call preventDefault by default
- [ ] Respects consent/redaction gating at capture time (zero capture when denied/unknown per config)

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Implement listener setup/teardown (M)
  - pointermove/pointerdown/pointerup + fallback events
  - Ensure cleanup on destroy/pagehide

- [ ] Normalize event fields (S)
  - timestamp, pointer type, movement deltas (no DOM selectors)
  - Keep raw coordinates only transiently for feature computation

- [ ] Integrate privacy gating (S)
  - Fast `shouldCollect` / `shouldSuppress` checks
  - Increment suppression counters when suppressed

### Integration & Hardening Additions

- [ ] **Wire config + defaults** (S) - Connect to config, validate inputs, and document defaults.
- [ ] **Diagnostics counters + reason codes** (S) - Add bounded counters and stable reason codes for degraded paths.
- [ ] **Fail-safe wrappers** (S) - Guard external API calls with safe wrappers/timeouts (where applicable).
- [ ] **Privacy/consent gating** (S) - Ensure capture-time suppression and tiering are enforced consistently.
- [ ] **Size/perf budgets** (S) - Ensure bounded memory/queue usage and hot-path work stays minimal.
- [ ] **Test harness coverage** (M) - Add/expand unit + integration tests for happy/error/edge/perf/privacy paths.
- [ ] **Docs + examples** (XS) - Update docs/readme snippets and include an integration example if relevant.
- [ ] **Cross-browser validation** (S) - Verify behavior on Chrome/Firefox/Safari and record known quirks.
- [ ] **Telemetry/schema validation** (S) - Ensure output conforms to schema and stays within byte budgets.

## Test Cases

### Happy Path

- **TC-001**: Pointer Events path captures events and forwards normalized samples
- **TC-002**: Touch fallback captures events and forwards normalized samples
- **TC-003**: Suppression in `.kbio-redact` region results in no samples and increments counters

### Error Cases

- **TC-010**: Listener registration fails (sandboxed environment) => collector disables itself without crash

### Performance Tests

- **TC-030**: Per-event handler stays lightweight under high-frequency pointermove

### Additional Coverage (Audit)

- **TC-EX-001**: US-1: Capture pointer/touch events and normalize input stream works in default configuration without errors.
- **TC-EX-002**: US-1: Capture pointer/touch events and normalize input stream works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-1: Capture pointer/touch events and normalize input stream produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-1: Capture pointer/touch events and normalize input stream throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-1: Capture pointer/touch events and normalize input stream stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-1: Capture pointer/touch events and normalize input stream (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).
- **TC-EX-050**: Keyboard-only navigation and default browser behaviors are unaffected (no preventDefault by default).
- **TC-EX-051**: Cross-browser behavior verified on Chrome/Firefox/Safari with graceful fallbacks.
- **TC-EX-060**: US-1: Capture pointer/touch events and normalize input stream degraded-mode reason codes are stable and documented.
- **TC-EX-061**: US-1: Capture pointer/touch events and normalize input stream degraded-mode reason codes are stable and documented.
- **TC-EX-062**: US-1: Capture pointer/touch events and normalize input stream degraded-mode reason codes are stable and documented.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Keep capture path minimal; do heavier work at gesture end rather than per-move.
