# US-5: Debug warnings for degraded signal quality

**Feature**: Cross-Browser and Cross-Device Support (Graceful Degradation)
**Size**: S
**Phase**: MVP
**Dependencies**: Diagnostics

## Description

As a developer, I want debug warnings when key capabilities are blocked or missing, so integrations don’t silently degrade without visibility.

## Acceptance Criteria

- [ ] In debug mode, SDK emits warnings for materially degraded capability sets (e.g., storage blocked, resource timing unavailable)
- [ ] Warnings contain:
  - capability name
  - reason code
  - recommended action (e.g., “enable collect_minimal” or “expect reduced fidelity”)
- [ ] Warnings contain no secrets and no raw payload bodies

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).
- [ ] Configuration is validated and invalid values are rejected/clamped deterministically.

## Technical Tasks

- [ ] Define “material degradation” thresholds (S)
  - e.g., indexedDB blocked, localStorage blocked, missing pointer+touch, etc.

- [ ] Emit warnings via diagnostics/event bus (S)
  - `warning` events plus optional console output in debug

- [ ] Ensure warnings are rate-limited (S)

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

- **TC-001**: debug=true emits warning when storage blocked
- **TC-002**: debug=false emits no warnings
- **TC-003**: warnings are rate-limited (no spam)
- **TC-004**: warning payload contains no api_key and no raw telemetry

### Additional Coverage (Audit)

- **TC-EX-001**: US-5: Debug warnings for degraded signal quality works in default configuration without errors.
- **TC-EX-002**: US-5: Debug warnings for degraded signal quality works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-5: Debug warnings for degraded signal quality produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-5: Debug warnings for degraded signal quality throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-5: Debug warnings for degraded signal quality stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-5: Debug warnings for degraded signal quality (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).
- **TC-EX-050**: Keyboard-only navigation and default browser behaviors are unaffected (no preventDefault by default).
- **TC-EX-051**: Cross-browser behavior verified on Chrome/Firefox/Safari with graceful fallbacks.
- **TC-EX-060**: US-5: Debug warnings for degraded signal quality degraded-mode reason codes are stable and documented.
- **TC-EX-061**: US-5: Debug warnings for degraded signal quality degraded-mode reason codes are stable and documented.
- **TC-EX-062**: US-5: Debug warnings for degraded signal quality degraded-mode reason codes are stable and documented.
- **TC-EX-063**: US-5: Debug warnings for degraded signal quality degraded-mode reason codes are stable and documented.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Make warnings actionable; avoid vague “something went wrong” messages.
