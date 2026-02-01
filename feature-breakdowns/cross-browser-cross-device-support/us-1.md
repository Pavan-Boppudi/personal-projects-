# US-1: Capability matrix computation (behavioral detection)

**Feature**: Cross-Browser and Cross-Device Support (Graceful Degradation)
**Size**: L
**Phase**: MVP
**Dependencies**: None

## Description

As a developer and security engineer, I want the SDK to compute a behavioral capability matrix (not just feature presence), so payloads always report what was available/blocked and collectors can gate probes safely.

## Acceptance Criteria

- [ ] Capability matrix includes storage, graphics, audio, network, input, environment hints
- [ ] Storage capability is behavioral (safe read/write/delete test), recording reasons on failure
- [ ] Missing APIs never cause uncaught errors
- [ ] Capability matrix is attached to every payload

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Define capability schema (S)
  - Browser name/version (best-effort)
  - Storage: local_storage/session_storage/indexed_db with reason
  - Network: webrtc/resource_timing/connection_api
  - Input: pointer/touch/keyboard

- [ ] Implement behavioral storage checks (M)
  - localStorage: set/get/remove in try/catch
  - indexedDB: open/transaction best-effort classification
  - Record `reason`: blocked/threw/unavailable

- [ ] Implement safe feature detection wrappers (S)
  - No permission prompts
  - Time-bounded probes

- [ ] Attach capabilities to payload builder (S)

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

### Happy Path

- **TC-001**: Capabilities reflect presence of localStorage when writable
- **TC-002**: Capabilities reflect indexedDB availability when open succeeds
- **TC-003**: Capabilities attached to payload envelope

### Error Cases

- **TC-010**: localStorage exists but throws on access => `local_storage=false` with reason `threw|blocked`
- **TC-011**: indexedDB blocked => `indexed_db=false` with reason `blocked`
- **TC-012**: Any capability probe throws => caught and recorded; SDK continues

### Edge Cases

- **TC-020**: navigator.connection absent (Safari) => `connection_api=false`, no crash
- **TC-021**: webrtc absent => `webrtc=false`, no crash

### Performance Tests

- **TC-030**: Capability probes complete within init budget (e.g., <10ms p95) in harness

### Security/Privacy Tests

- **TC-040**: Probes do not trigger permission prompts (no geolocation, no microphone, etc.)

### Additional Coverage (Audit)

- **TC-EX-001**: US-1: Capability matrix computation (behavioral detection) works in default configuration without errors.
- **TC-EX-002**: US-1: Capability matrix computation (behavioral detection) works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-1: Capability matrix computation (behavioral detection) produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-1: Capability matrix computation (behavioral detection) throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-1: Capability matrix computation (behavioral detection) stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-1: Capability matrix computation (behavioral detection) (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Prefer conservative classification: if uncertain, mark as unavailable and degrade rather than risk crash.
