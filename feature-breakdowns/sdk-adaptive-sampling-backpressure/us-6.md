# US-6: Save-Data handling

**Feature**: SDK Adaptive Sampling & Backpressure Controller
**Size**: S
**Phase**: V1
**Dependencies**: Privacy

## Description

As a user on constrained connections/devices, I want the SDK to respect the browser “Save-Data” signal by reducing collection and network usage by default, while allowing explicit integrator overrides when permitted.

## Acceptance Criteria

- [ ] Detect Save-Data via `navigator.connection.saveData` when available.
- [ ] When Save-Data is true, SDK defaults to minimal tier and reduced sampling/pacing unless explicitly overridden.
- [ ] Save-Data state is visible in the payload audit layer (privacy/capabilities) and in diagnostics counters.
- [ ] Save-Data handling never increases invasiveness; it can only reduce collection unless integrator explicitly opts out.

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

### Detection

- [ ] **Probe Save-Data** (S) - Safe wrapper around `navigator.connection.saveData`.
- [ ] **Handle missing Connection API** (XS) - Treat as unknown; record capability reason.

### Policy

- [ ] **Default to minimal** (S) - If Save-Data true and no explicit override.
- [ ] **Apply reduced sampling** (S) - Lower mouse sample Hz; increase send interval; reduce optional probes.
- [ ] **Allow explicit override** (S) - Require explicit config `privacy.ignore_save_data=true` (or similar) to keep standard.

### Auditability

- [ ] **Expose in capabilities** (S) - `capabilities.network.save_data=true|false|unknown`.
- [ ] **Expose in diagnostics** (S) - `controller.save_data_detected` and `controller.save_data_policy_applied`.

### Integration & Hardening Additions

- [ ] **Wire config + defaults** (S) - Connect to config, validate inputs, and document defaults.
- [ ] **Diagnostics counters + reason codes** (S) - Add bounded counters and stable reason codes for degraded paths.
- [ ] **Fail-safe wrappers** (S) - Guard external API calls with safe wrappers/timeouts (where applicable).
- [ ] **Privacy/consent gating** (S) - Ensure capture-time suppression and tiering are enforced consistently.
- [ ] **Size/perf budgets** (S) - Ensure bounded memory/queue usage and hot-path work stays minimal.
- [ ] **Test harness coverage** (M) - Add/expand unit + integration tests for happy/error/edge/perf/privacy paths.
- [ ] **Docs + examples** (XS) - Update docs/readme snippets and include an integration example if relevant.

## Test Cases

### Policy Applied

- **TC-001**: Save-Data true; verify tier minimal and sampling reduced by default.
- **TC-002**: Save-Data true with explicit override; verify standard tier remains (and audit shows override).

### Auditability

- **TC-010**: Payload includes save_data signal in capabilities and privacy tier reflects applied policy.

### Missing API

- **TC-020**: Connection API missing; verify safe no-op and capability reason recorded.

### Additional Coverage (Audit)

- **TC-EX-001**: US-6: Save-Data handling works in default configuration without errors.
- **TC-EX-002**: US-6: Save-Data handling works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-6: Save-Data handling produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-6: Save-Data handling throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-6: Save-Data handling stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-6: Save-Data handling (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).
- **TC-EX-050**: Keyboard-only navigation and default browser behaviors are unaffected (no preventDefault by default).
- **TC-EX-051**: Cross-browser behavior verified on Chrome/Firefox/Safari with graceful fallbacks.
- **TC-EX-060**: US-6: Save-Data handling degraded-mode reason codes are stable and documented.
- **TC-EX-061**: US-6: Save-Data handling degraded-mode reason codes are stable and documented.
- **TC-EX-062**: US-6: Save-Data handling degraded-mode reason codes are stable and documented.
- **TC-EX-063**: US-6: Save-Data handling degraded-mode reason codes are stable and documented.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Save-Data is a user intent signal; default behavior should respect it and be transparent.
