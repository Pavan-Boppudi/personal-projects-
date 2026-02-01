# US-7: Controller configuration knobs

**Feature**: SDK Adaptive Sampling & Backpressure Controller
**Size**: S
**Phase**: V1
**Dependencies**: US-1

## Description

As an integrator, I want safe configuration knobs for the controller so I can tune thresholds and policies for my app (low-end devices vs high-end) without risking unsafe behavior or unbounded resource usage.

## Acceptance Criteria

- [ ] Controller exposes a documented config block with safe defaults for:
  - evaluation interval
  - queue utilization thresholds
  - max queue age threshold
  - payload size threshold
  - CPU/longtask threshold
  - sampling step schedule (mouse Hz)
  - pacing backoff parameters
- [ ] Invalid configs are rejected or clamped deterministically with diagnostics reason codes.
- [ ] Config cannot be used to increase invasiveness beyond explicit privacy tier settings (controller can only reduce).

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).
- [ ] Configuration is validated and invalid values are rejected/clamped deterministically.

## Technical Tasks

### Config Schema

- [ ] **Define `BackpressureConfig`** (S) - Typed config with defaults and bounds.
- [ ] **Validate at init** (S) - Clamp numeric ranges; enforce min/max and required relationships.

### Safe Defaults

- [ ] **Ship default thresholds** (S) - Conservative settings that avoid oscillation.
- [ ] **Document effects** (S) - Explain what each knob does and typical values.

### Diagnostics

- [ ] **Record config validation events** (S) - `controller.config_invalid` counter and reason codes for each invalid field.

### Integration & Hardening Additions

- [ ] **Wire config + defaults** (S) - Connect to config, validate inputs, and document defaults.
- [ ] **Diagnostics counters + reason codes** (S) - Add bounded counters and stable reason codes for degraded paths.
- [ ] **Fail-safe wrappers** (S) - Guard external API calls with safe wrappers/timeouts (where applicable).
- [ ] **Privacy/consent gating** (S) - Ensure capture-time suppression and tiering are enforced consistently.
- [ ] **Size/perf budgets** (S) - Ensure bounded memory/queue usage and hot-path work stays minimal.
- [ ] **Test harness coverage** (M) - Add/expand unit + integration tests for happy/error/edge/perf/privacy paths.
- [ ] **Docs + examples** (XS) - Update docs/readme snippets and include an integration example if relevant.

## Test Cases

### Validation

- **TC-001**: Negative evaluation interval; verify clamped to minimum and reason code recorded.
- **TC-002**: Thresholds out of [0,1] range; verify clamped and diagnostics recorded.

### Defaults

- **TC-010**: No config provided; verify defaults applied and controller runs.

### Privacy Guardrail

- **TC-020**: Attempt to configure controller to raise tier to extended under pressure; verify rejected (controller only reduces).

### Additional Coverage (Audit)

- **TC-EX-001**: US-7: Controller configuration knobs works in default configuration without errors.
- **TC-EX-002**: US-7: Controller configuration knobs works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-7: Controller configuration knobs produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-7: Controller configuration knobs throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-7: Controller configuration knobs stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-7: Controller configuration knobs (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).
- **TC-EX-050**: Keyboard-only navigation and default browser behaviors are unaffected (no preventDefault by default).
- **TC-EX-051**: Cross-browser behavior verified on Chrome/Firefox/Safari with graceful fallbacks.
- **TC-EX-060**: US-7: Controller configuration knobs degraded-mode reason codes are stable and documented.
- **TC-EX-061**: US-7: Controller configuration knobs degraded-mode reason codes are stable and documented.
- **TC-EX-062**: US-7: Controller configuration knobs degraded-mode reason codes are stable and documented.
- **TC-EX-063**: US-7: Controller configuration knobs degraded-mode reason codes are stable and documented.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Configuration should be “safe by construction”: even bad values should not break the app or create runaway behavior.
