# US-8: Baseline comparisons across versions

**Feature**: SDK Performance Budget Harness
**Size**: M
**Phase**: V1
**Dependencies**: US-7

## Description

As a perf engineer, I want baseline comparisons so we can detect regressions even when metrics remain under absolute budgets, and so we can detect gradual drift over time.

## Acceptance Criteria

- [ ] Harness can compare current run metrics to a stored baseline for the same scenario/browser.
- [ ] Regressions are flagged when deltas exceed thresholds (e.g., +20% init p95).
- [ ] Noise is handled via repeat runs, smoothing, or tolerances.
- [ ] CI output includes the baseline value, current value, delta, and threshold.

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

### Baseline Storage

- [ ] **Define baseline file format** (S) - JSON keyed by scenario + browser.
- [ ] **Choose baseline source** (S) - Main branch artifact or checked-in baseline file.

### Comparison Logic

- [ ] **Compute deltas** (S) - Absolute and percent deltas.
- [ ] **Apply thresholds** (S) - warn vs fail thresholds per metric.
- [ ] **Handle missing baseline** (S) - Fail or warn with actionable instructions.

### Noise Control

- [ ] **Repeat runs** (S) - Run scenarios N times and take median/p95-of-medians.
- [ ] **Stabilize environment** (S) - Pin browser versions in CI where possible.

### Integration & Hardening Additions

- [ ] **Wire config + defaults** (S) - Connect to config, validate inputs, and document defaults.
- [ ] **Diagnostics counters + reason codes** (S) - Add bounded counters and stable reason codes for degraded paths.
- [ ] **Fail-safe wrappers** (S) - Guard external API calls with safe wrappers/timeouts (where applicable).
- [ ] **Privacy/consent gating** (S) - Ensure capture-time suppression and tiering are enforced consistently.
- [ ] **Size/perf budgets** (S) - Ensure bounded memory/queue usage and hot-path work stays minimal.
- [ ] **Test harness coverage** (M) - Add/expand unit + integration tests for happy/error/edge/perf/privacy paths.
- [ ] **Docs + examples** (XS) - Update docs/readme snippets and include an integration example if relevant.

## Test Cases

### Regression Detection

- **TC-001**: Current init p95 > baseline by threshold; verify CI flags regression with delta.
- **TC-002**: Current metric under baseline; verify no regression flagged.

### Missing Baseline

- **TC-010**: Baseline absent for a scenario; verify actionable warning/fail output.

### Additional Coverage (Audit)

- **TC-EX-001**: US-8: Baseline comparisons across versions works in default configuration without errors.
- **TC-EX-002**: US-8: Baseline comparisons across versions works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-8: Baseline comparisons across versions produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-8: Baseline comparisons across versions throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-8: Baseline comparisons across versions stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-8: Baseline comparisons across versions (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).
- **TC-EX-050**: Keyboard-only navigation and default browser behaviors are unaffected (no preventDefault by default).
- **TC-EX-051**: Cross-browser behavior verified on Chrome/Firefox/Safari with graceful fallbacks.
- **TC-EX-060**: US-8: Baseline comparisons across versions degraded-mode reason codes are stable and documented.
- **TC-EX-061**: US-8: Baseline comparisons across versions degraded-mode reason codes are stable and documented.
- **TC-EX-062**: US-8: Baseline comparisons across versions degraded-mode reason codes are stable and documented.
- **TC-EX-063**: US-8: Baseline comparisons across versions degraded-mode reason codes are stable and documented.
- **TC-EX-064**: US-8: Baseline comparisons across versions degraded-mode reason codes are stable and documented.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Absolute budgets prevent disasters; baselines prevent slow regressions.
