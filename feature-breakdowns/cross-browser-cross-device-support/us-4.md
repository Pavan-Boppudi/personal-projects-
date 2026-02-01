# US-4: Safe API wrapper utilities

**Feature**: Cross-Browser and Cross-Device Support (Graceful Degradation)
**Size**: M
**Phase**: MVP
**Dependencies**: US-1

## Description

As an SDK maintainer, I want standardized safe wrappers for fragile browser APIs (storage, WebGL, performance, connection APIs), so collectors never crash the host app and missing/blocked behavior is reported consistently.

## Acceptance Criteria

- [ ] A shared wrapper API exists for “probe” operations with:
  - try/catch error isolation
  - time budgets (timeouts)
  - stable reason codes (`UNAVAILABLE_OR_BLOCKED`, `THREW`, `TIMEOUT`)
- [ ] Wrappers do not trigger permission prompts (no permissioned APIs)
- [ ] Wrappers are reusable across modules (device/network/identity/transport)
- [ ] Wrapper failures are recorded via diagnostics and/or missing_signals without leaking sensitive data

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Implement `SafeApi` wrapper primitives (M)
  - `safeCall(fn) -> { ok, value?, reason? }`
  - `withTimeout(promise, ms) -> { ok, value?, reason: TIMEOUT }`

- [ ] Standardize error classification (S)
  - missing API vs throws vs timeout
  - ensure consistent mapping across browsers

- [ ] Add integration examples (S)
  - storage probe wrapper
  - webgl context creation wrapper
  - resource timing wrapper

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

- **TC-001**: wrapper returns ok/value when API succeeds
- **TC-002**: wrapper returns THREW when API throws
- **TC-003**: wrapper returns UNAVAILABLE_OR_BLOCKED when API missing
- **TC-004**: wrapper returns TIMEOUT when operation exceeds budget

### Edge Cases

- **TC-020**: wrapper does not leak thrown error objects into logs by default
- **TC-021**: timeout wrapper does not leave dangling timers

### Performance Tests

- **TC-030**: wrappers add negligible overhead on hot paths

### Security/Privacy Tests

- **TC-040**: wrappers never call permissioned APIs (no geolocation, no mic/camera)

### Additional Coverage (Audit)

- **TC-EX-001**: US-4: Safe API wrapper utilities works in default configuration without errors.
- **TC-EX-002**: US-4: Safe API wrapper utilities works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-4: Safe API wrapper utilities produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-4: Safe API wrapper utilities throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-4: Safe API wrapper utilities stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-4: Safe API wrapper utilities (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).
- **TC-EX-050**: Keyboard-only navigation and default browser behaviors are unaffected (no preventDefault by default).
- **TC-EX-051**: Cross-browser behavior verified on Chrome/Firefox/Safari with graceful fallbacks.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Prefer skipping a probe and recording the reason over attempting risky fallbacks.
