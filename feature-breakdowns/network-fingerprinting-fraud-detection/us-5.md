# US-5: Missing signals + capabilities integration

**Feature**: Network Telemetry Data Collection
**Size**: M
**Phase**: MVP
**Dependencies**: US-1, US-3, US-4

## Description

As a backend and security engineer, I want missing/blocked signals to be explicitly reported with stable reason codes and capability flags, so the backend can interpret partial telemetry honestly and customers can debug degraded environments.

## Acceptance Criteria

- [ ] When a signal is unavailable/blocked/throws/timeout, add `missing_signals[]` with stable reason code
- [ ] Capability matrix reflects availability (e.g., `capabilities.network.connection_api=false`)
- [ ] Reasons use standard codes (`UNAVAILABLE_OR_BLOCKED`, `THREW`, `TIMEOUT`, `DISABLED_BY_TIER`, `DISABLED_BY_CONFIG`, `CONSENT_DENIED`)
- [ ] Missing signals are additive per module and never cause crashes

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Implement missing-signal recording utilities (S)
  - Add helper for `addMissingSignal(name, reason)`
  - Prevent duplicate entries (same name) unless reason changes (policy documented)

- [ ] Map network feature probes to capability flags (S)
  - connection_api
  - resource_timing
  - webrtc

- [ ] Ensure payload includes both capabilities and missing_signals (S)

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

- **TC-001**: Connection API missing => capabilities.network.connection_api=false and missing_signals includes connection_api
- **TC-002**: Resource timing blocked => capabilities.network.resource_timing=false and missing_signals includes resource_timing
- **TC-003**: WebRTC absent => capabilities.network.webrtc=false and signals.webrtc.available=false

### Error Cases

- **TC-010**: Probe throws => reason THREW recorded
- **TC-011**: Probe times out => reason TIMEOUT recorded

### Edge Cases

- **TC-020**: Multiple missing signals recorded without duplication
- **TC-021**: Same signal missing for different reasons over time => reason update policy followed
- **TC-022**: Consent denied => missing_signals reason CONSENT_DENIED for network module

### Security/Privacy Tests

- **TC-040**: Missing signal reporting contains no sensitive values (no URLs, no request bodies)

### Additional Coverage (Audit)

- **TC-EX-001**: US-5: Missing signals + capabilities integration works in default configuration without errors.
- **TC-EX-002**: US-5: Missing signals + capabilities integration works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-5: Missing signals + capabilities integration produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-5: Missing signals + capabilities integration throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-5: Missing signals + capabilities integration stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-5: Missing signals + capabilities integration (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).
- **TC-EX-050**: Keyboard-only navigation and default browser behaviors are unaffected (no preventDefault by default).

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Missing signals + capabilities are the primary “truth” for degraded-mode interpretation.
