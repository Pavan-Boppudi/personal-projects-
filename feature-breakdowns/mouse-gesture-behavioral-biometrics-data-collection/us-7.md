# US-7: Optional batch aggregates

**Feature**: Mouse/Pointer Gesture Biometrics Data Collection
**Size**: S
**Phase**: V1
**Dependencies**: US-2

## Description

As a fraud analytics team, we want optional, privacy-safe batch aggregates so we can get coarse distributional signals (counts and percentiles) without needing raw gesture lists, while keeping computation bounded and avoiding reintroducing coordinate leakage.

## Acceptance Criteria

- [ ] Aggregates are disabled by default and enabled explicitly via config.
- [ ] Aggregates are derived only from already-computed gesture tuples (never from raw point arrays at flush time).
- [ ] The `batch_aggregates` object is shallow and bounded (no unbounded arrays; fixed set of keys).
- [ ] At minimum, aggregates can include:
  - `gesture_count`
  - `duration_ms_p50`, `duration_ms_p90`
  - `avg_velocity_p50`, `avg_velocity_p90` (or similar)
- [ ] Computation happens at gesture end or flush, not per pointermove event.
- [ ] Failures to compute aggregates do not block emission of gesture tuples.

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

### Configuration

- [ ] **Add config option** (S) - `collectors.mouse.batch_aggregates.enabled` and a list of which aggregates to include.
- [ ] **Add caps** (S) - Max gestures per batch used for aggregates (e.g., first N) to bound sorting costs.

### Aggregate Computation

- [ ] **Define aggregate schema** (S) - Fixed set of numeric keys and integer counts.
- [ ] **Compute counts** (XS) - total gestures, click_count (derived from click_type != 0).
- [ ] **Compute percentiles** (M) - For a bounded list, compute p50/p90 by sorting arrays of derived values from tuples.
- [ ] **Handle empty batch** (XS) - Omit `batch_aggregates` when no gestures.

### Privacy & Leakage Prevention

- [ ] **No coordinate inputs** (S) - Ensure aggregate functions accept only tuples, not raw points.
- [ ] **No high-entropy fields** (S) - Avoid aggregates that could become unique fingerprints (keep to coarse distribution metrics).

### Diagnostics

- [ ] **Counters** (S) - `mouse.aggregates_enabled`, `mouse.aggregates_emitted`, `mouse.aggregates_failed`.
- [ ] **Reason codes** (S) - `aggregate_compute_failed`, `aggregate_disabled`, `aggregate_cap_applied`.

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

- **TC-001**: Aggregates enabled; batch of 10 gestures; verify `gesture_count=10` and percentiles are present.
- **TC-002**: Aggregates disabled; verify `batch_aggregates` omitted.

### Boundedness

- **TC-010**: Batch contains 10,000 gestures; verify aggregate computation applies cap and remains performant.
- **TC-011**: Ensure `batch_aggregates` has only expected fixed keys (no arrays).

### Privacy / No Coordinates

- **TC-020**: Ensure aggregate computation code path never accesses raw coordinate arrays.
- **TC-021**: Ensure payload contains no x/y or per-point data even when aggregates enabled.

### Robustness

- **TC-030**: Malformed tuple value (NaN) encountered; verify aggregate computation skips/drops it and still emits tuples.

### Additional Coverage (Audit)

- **TC-EX-001**: US-7: Optional batch aggregates works in default configuration without errors.
- **TC-EX-002**: US-7: Optional batch aggregates works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-7: Optional batch aggregates produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-7: Optional batch aggregates throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-7: Optional batch aggregates stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-7: Optional batch aggregates (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).
- **TC-EX-050**: Keyboard-only navigation and default browser behaviors are unaffected (no preventDefault by default).
- **TC-EX-051**: Cross-browser behavior verified on Chrome/Firefox/Safari with graceful fallbacks.
- **TC-EX-060**: US-7: Optional batch aggregates degraded-mode reason codes are stable and documented.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Percentiles are computed over already-computed tuple fields; do not keep raw point history for aggregates.
