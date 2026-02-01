# US-8: Module-specific pressure hooks

**Feature**: SDK Adaptive Sampling & Backpressure Controller
**Size**: M
**Phase**: V1
**Dependencies**: Collectors

## Description

As an SDK maintainer, I want collectors to expose module-specific pressure signals (buffer fullness, estimated bytes, handler costs) so the controller can apply targeted actions (reduce mouse sampling, cap keyboard events, skip optional sensors) instead of blunt global downgrades.

## Acceptance Criteria

- [ ] Each collector can report bounded pressure metrics to the controller (no high-cardinality labels).
- [ ] Controller can apply localized actions per module:
  - mouse: reduce sample Hz
  - keyboard: cap per-window events and drop overflow
  - sensors/probes: disable optional collectors under pressure
- [ ] Local actions are auditable via integrity counters and diagnostics reason codes.
- [ ] Module hooks do not require DOM access and do not interfere with user input behavior.

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

### Pressure Interface

- [ ] **Define `CollectorPressure` contract** (S) - `{module, buffer_items, buffer_bytes_est, last_handler_us_p95?}`.
- [ ] **Add periodic reporting** (S) - Collectors expose getters; controller polls at evaluation interval.

### Module Actions

- [ ] **Mouse action hook** (M) - `setSampleHzEffective(hz)` and report `sample_hz_effective`.
- [ ] **Keyboard action hook** (M) - `setEventCapPerWindow(n)` and report `keyboard_cap_active`.
- [ ] **Disable optional collectors** (S) - e.g., mobile sensors, expensive probes when CPU high.

### Diagnostics

- [ ] **Counters** (S) - `controller.module_actions.mouse_sampling_reduced`, `controller.module_actions.keyboard_capped`, `controller.module_actions.optional_disabled`.
- [ ] **Reason codes** (S) - `MODULE_PRESSURE_HIGH`, `CPU_HIGH`, `QUEUE_HIGH`.

### Integration & Hardening Additions

- [ ] **Wire config + defaults** (S) - Connect to config, validate inputs, and document defaults.
- [ ] **Diagnostics counters + reason codes** (S) - Add bounded counters and stable reason codes for degraded paths.
- [ ] **Fail-safe wrappers** (S) - Guard external API calls with safe wrappers/timeouts (where applicable).
- [ ] **Privacy/consent gating** (S) - Ensure capture-time suppression and tiering are enforced consistently.
- [ ] **Size/perf budgets** (S) - Ensure bounded memory/queue usage and hot-path work stays minimal.
- [ ] **Test harness coverage** (M) - Add/expand unit + integration tests for happy/error/edge/perf/privacy paths.
- [ ] **Docs + examples** (XS) - Update docs/readme snippets and include an integration example if relevant.

## Test Cases

### Mouse

- **TC-001**: Force mouse buffer fullness high; verify controller reduces sample Hz and records action counter.

### Keyboard

- **TC-010**: Force keyboard burst; verify controller enables cap and dropped_counts increments.

### Optional Collectors

- **TC-020**: CPU high signal; verify optional sensor collection disables (extended tier) and reason codes recorded.

### Robustness

- **TC-030**: Missing pressure info from a module; verify controller continues safely without crashing.

### Additional Coverage (Audit)

- **TC-EX-001**: US-8: Module-specific pressure hooks works in default configuration without errors.
- **TC-EX-002**: US-8: Module-specific pressure hooks works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-8: Module-specific pressure hooks produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-8: Module-specific pressure hooks throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-8: Module-specific pressure hooks stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-8: Module-specific pressure hooks (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).
- **TC-EX-050**: Keyboard-only navigation and default browser behaviors are unaffected (no preventDefault by default).
- **TC-EX-051**: Cross-browser behavior verified on Chrome/Firefox/Safari with graceful fallbacks.
- **TC-EX-060**: US-8: Module-specific pressure hooks degraded-mode reason codes are stable and documented.
- **TC-EX-061**: US-8: Module-specific pressure hooks degraded-mode reason codes are stable and documented.
- **TC-EX-062**: US-8: Module-specific pressure hooks degraded-mode reason codes are stable and documented.
- **TC-EX-063**: US-8: Module-specific pressure hooks degraded-mode reason codes are stable and documented.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Targeted actions preserve value: drop the noisiest/least critical signals first (often mouse sampling) before degrading core keyboard timing.
