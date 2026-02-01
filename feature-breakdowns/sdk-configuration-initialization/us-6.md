# US-6: Collector enablement configuration

**Feature**: SDK Configuration & Initialization
**Size**: M
**Phase**: MVP
**Dependencies**: US-1

## Description

As a frontend developer, I want to enable/disable individual collectors via `config.collectors`, so I can control which data is collected based on legal/compliance requirements and performance constraints.

This story focuses on **configuration wiring**. Each collector’s internal behavior is defined in its respective feature spec.

## Acceptance Criteria

- [ ] `config.collectors.keyboard.enabled` toggles keyboard collector start/stop
- [ ] `config.collectors.mouse.enabled` toggles mouse collector start/stop
- [ ] `config.collectors.mouse.sample_hz` is validated and applied when mouse is enabled
- [ ] `config.collectors.device.enabled` toggles device telemetry collection
- [ ] `config.collectors.network.enabled` toggles network telemetry collection
- [ ] Disabled collectors do not attach listeners, allocate buffers, or emit telemetry
- [ ] Collector enablement respects consent gating (privacy manager) and capability gating (compatibility)

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Add `collectors` block to `KbioConfig` types (S)
  - keyboard: { enabled?: boolean }
  - mouse: { enabled?: boolean; sample_hz?: number }
  - device: { enabled?: boolean }
  - network: { enabled?: boolean }

- [ ] Validate collector config (S)
  - enabled fields are boolean if present
  - mouse.sample_hz within safe bounds (e.g., 1..60) and integer

- [ ] Wire enablement into module initialization sequence (M)
  - Only start collector if enabled and consent allows and capabilities allow
  - Ensure “disabled” collectors remain absent from payloads

- [ ] Wire runtime updates for enablement (S)
  - updateConfig can enable/disable collectors deterministically
  - stopping removes listeners and prevents new buffering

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

### Happy Path — Enable/Disable

- **TC-001**: keyboard enabled => keyboard collector starts
- **TC-002**: keyboard disabled => keyboard collector does not start and produces no telemetry
- **TC-003**: mouse disabled => no pointer listeners registered
- **TC-004**: device disabled => no device telemetry block emitted
- **TC-005**: network disabled => no network telemetry block emitted

### Mouse Sampling

- **TC-010**: mouse.sample_hz applied (effective sampling rate close to configured)
- **TC-011**: omit mouse.sample_hz uses documented default

### Runtime Updates

- **TC-020**: updateConfig disables keyboard => stops capturing immediately
- **TC-021**: updateConfig enables mouse => listeners attach once; telemetry begins
- **TC-022**: updateConfig toggles mouse.sample_hz => effective rate changes without crashing

### Validation Errors

- **TC-030**: mouse.sample_hz=0 => validation error
- **TC-031**: mouse.sample_hz=1000 => validation error
- **TC-032**: collectors.keyboard.enabled='yes' => validation error

### Edge Cases

- **TC-040**: consent denied overrides enabled collectors (no telemetry)
- **TC-041**: capabilities missing required APIs => collector does not start; diagnostics indicates why
- **TC-042**: disable collector while a flush is in progress => no crash; future payloads omit collector

### Performance Tests

- **TC-050**: disabled collectors do not allocate buffers or schedule work

### Additional Coverage (Audit)

- **TC-EX-001**: US-6: Collector enablement configuration works in default configuration without errors.
- **TC-EX-002**: US-6: Collector enablement configuration works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-6: Collector enablement configuration produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-6: Collector enablement configuration throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Defaults should be “safe and predictable” and must be documented (see US-3 for default config behavior).
