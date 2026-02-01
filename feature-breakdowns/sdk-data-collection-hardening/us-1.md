# US-1: No-crash invariant + safe wrappers everywhere

**Feature**: SDK Data Collection Hardening (Unbreakable Mode)
**Size**: M
**Phase**: MVP
**Dependencies**: Cross-browser safe wrappers

## Description

As a customer developer, I want the SDK to never crash my app, so every collector/probe/transport path is guarded with safe wrappers, timeouts, and typed error classification.

## Acceptance Criteria

- [ ] No uncaught exceptions from collectors/transport during normal operation or failures
- [ ] Probes are time-bounded and abort/skip safely on timeouts
- [ ] Errors are classified into stable reason codes and surfaced via diagnostics

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).
- [ ] Configuration is validated and invalid values are rejected/clamped deterministically.

## Technical Tasks

- [ ] Standardize safe wrapper utilities (S)
  - try/catch wrapper with classification (`UNAVAILABLE_OR_BLOCKED`, `THREW`, `TIMEOUT`)
  - timeout helper

- [ ] Apply wrappers across modules (M)
  - Device probes
  - Network probes
  - Storage operations
  - Transport send calls

- [ ] Add test harness for “never crash” (S)
  - Inject throwing mocks for key APIs and verify SDK continues safely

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

- **TC-001**: Normal capture/send path produces payload with no errors

### Error Cases

- **TC-010**: localStorage throws on read/write => SDK continues and records reason
- **TC-011**: WebGL context creation throws => device module degrades without crash
- **TC-012**: fetch throws => transport records error and retries safely

### Performance Tests

- **TC-030**: Wrappers add minimal overhead on hot paths (no long tasks)

### Additional Coverage (Audit)

- **TC-EX-001**: US-1: No-crash invariant + safe wrappers everywhere works in default configuration without errors.
- **TC-EX-002**: US-1: No-crash invariant + safe wrappers everywhere works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-1: No-crash invariant + safe wrappers everywhere produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-1: No-crash invariant + safe wrappers everywhere throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-1: No-crash invariant + safe wrappers everywhere stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-1: No-crash invariant + safe wrappers everywhere (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).
- **TC-EX-050**: Keyboard-only navigation and default browser behaviors are unaffected (no preventDefault by default).
- **TC-EX-051**: Cross-browser behavior verified on Chrome/Firefox/Safari with graceful fallbacks.
- **TC-EX-060**: US-1: No-crash invariant + safe wrappers everywhere degraded-mode reason codes are stable and documented.
- **TC-EX-061**: US-1: No-crash invariant + safe wrappers everywhere degraded-mode reason codes are stable and documented.
- **TC-EX-062**: US-1: No-crash invariant + safe wrappers everywhere degraded-mode reason codes are stable and documented.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- “Never break the host app” is higher priority than completeness of signals; always prefer skipping over crashing.
