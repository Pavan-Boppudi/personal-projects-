# US-4: Init regression budget for capability probes

**Feature**: SDK Performance Budget Harness
**Size**: S
**Phase**: MVP
**Dependencies**: Cross-browser

## Description

As a perf engineer, I want init-time probe work (capabilities + device/network probing) to have explicit budgets and regression tests so the SDK remains “unbreakable” on slow devices and across browser quirks.

## Acceptance Criteria

- [ ] Harness measures `kbio.init()` wall time and separates:
  - capability matrix probes
  - device/network probe work
  - collector listener attachment
- [ ] Probe budgets are enforced:
  - standard probe budget <= 15ms per probe
  - extended probe budget <= 25ms per probe
  - init p95 <= 50ms on harness pages
- [ ] Failures produce actionable output identifying the slow probe/module (by name), without dumping raw data.

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).
- [ ] Configuration is validated and invalid values are rejected/clamped deterministically.

## Technical Tasks

### Instrumentation

- [ ] **Add perf marks around init phases** (S) - `init.start`, `init.capabilities.end`, `init.probes.end`, `init.collectors.end`.
- [ ] **Expose per-probe timings (debug only)** (M) - Collector/probe wrappers report duration buckets per probe name.

### Harness Scenarios

- [ ] **Run init scenario** (S) - Cold page load; call `kbio.init()`; record timings.
- [ ] **Run CPU-throttled scenario** (S) - If CI supports, throttle CPU to catch slow-path regressions.

### Budgets & Fail Messages

- [ ] **Encode budgets** (S) - Hard thresholds in harness config.
- [ ] **Produce actionable report** (S) - Print top slow probes and deltas vs baseline.

### Integration & Hardening Additions

- [ ] **Wire config + defaults** (S) - Connect to config, validate inputs, and document defaults.
- [ ] **Diagnostics counters + reason codes** (S) - Add bounded counters and stable reason codes for degraded paths.
- [ ] **Fail-safe wrappers** (S) - Guard external API calls with safe wrappers/timeouts (where applicable).
- [ ] **Privacy/consent gating** (S) - Ensure capture-time suppression and tiering are enforced consistently.
- [ ] **Size/perf budgets** (S) - Ensure bounded memory/queue usage and hot-path work stays minimal.
- [ ] **Test harness coverage** (M) - Add/expand unit + integration tests for happy/error/edge/perf/privacy paths.
- [ ] **Docs + examples** (XS) - Update docs/readme snippets and include an integration example if relevant.

## Test Cases

### Init Phase Budgeting

- **TC-001**: Init run produces phase timings and stays within p95 budget.
- **TC-002**: Artificially slow a probe; verify harness fails and report identifies probe name and duration bucket.
- **TC-003**: Browser missing an API; verify probe marks missing_signals and does not block init.

### Additional Coverage (Audit)

- **TC-EX-001**: US-4: Init regression budget for capability probes works in default configuration without errors.
- **TC-EX-002**: US-4: Init regression budget for capability probes works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-4: Init regression budget for capability probes produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-4: Init regression budget for capability probes throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-4: Init regression budget for capability probes stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-4: Init regression budget for capability probes (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).
- **TC-EX-050**: Keyboard-only navigation and default browser behaviors are unaffected (no preventDefault by default).
- **TC-EX-051**: Cross-browser behavior verified on Chrome/Firefox/Safari with graceful fallbacks.
- **TC-EX-060**: US-4: Init regression budget for capability probes degraded-mode reason codes are stable and documented.
- **TC-EX-061**: US-4: Init regression budget for capability probes degraded-mode reason codes are stable and documented.
- **TC-EX-062**: US-4: Init regression budget for capability probes degraded-mode reason codes are stable and documented.
- **TC-EX-063**: US-4: Init regression budget for capability probes degraded-mode reason codes are stable and documented.
- **TC-EX-064**: US-4: Init regression budget for capability probes degraded-mode reason codes are stable and documented.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- The goal is regression detection: “which probe got slower and when” with minimal noise.
