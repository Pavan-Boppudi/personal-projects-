# US-1: Attach identity context to every payload

**Feature**: Session & Identity Management
**Size**: M
**Phase**: MVP
**Dependencies**: None

## Description

As a developer, I want `device_id`, `session_id`, and `session_pulse` to be attached to every payload automatically, so collectors and transport do not need to manage correlation context themselves.

## Acceptance Criteria

- [ ] Every built/queued/sent payload includes `identity.device_id`, `identity.session_id`, and `identity.session_pulse`
- [ ] `identity.user` is omitted unless explicitly set via `kbio.identify()`
- [ ] `session_pulse` increments exactly once per payload build (continuous or single-event)
- [ ] Identity attachment does not block the main thread (no sync IndexedDB reads)
- [ ] Identity attachment never throws uncaught errors (fail-secure)

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Define wire identity types (XS)
  - Add `IdentityContext` internal type (device/session/pulse/user hashes)
  - Ensure wire keys are snake_case on serialization

- [ ] Implement `IdentityManager` skeleton (S)
  - Add in-memory state: deviceId, sessionId, sessionPulse, userHashes
  - Add `getIdentityForPayload()` that returns an immutable snapshot
  - Snapshot is JSON-serializable and immutable (defensive copy + freeze)

- [ ] Integrate `IdentityManager` into payload builder (M)
  - Ensure payload builder requests identity snapshot during build
  - Increment `session_pulse` at build time (not at send time)

- [ ] Add initialization sequencing (S)
  - Ensure identity is initialized before any collector starts buffering
  - Ensure identity is available for `single_event` payloads

- [ ] Add diagnostics counters (S)
  - Counter: `identity.pulse_increments`
  - Counter: `identity.attach_success`
  - Counter: `identity.attach_failures` (sanitized reason codes)

### Integration & Hardening Additions

- [ ] **Wire config + defaults** (S) - Connect to config, validate inputs, and document defaults.
- [ ] **Diagnostics counters + reason codes** (S) - Add bounded counters and stable reason codes for degraded paths.
- [ ] **Fail-safe wrappers** (S) - Guard external API calls with safe wrappers/timeouts (where applicable).
- [ ] **Privacy/consent gating** (S) - Ensure capture-time suppression and tiering are enforced consistently.
- [ ] **Size/perf budgets** (S) - Ensure bounded memory/queue usage and hot-path work stays minimal.
- [ ] **Test harness coverage** (M) - Add/expand unit + integration tests for happy/error/edge/perf/privacy paths.
- [ ] **Docs + examples** (XS) - Update docs/readme snippets and include an integration example if relevant.
- [ ] **SSR/Node-safe guards** (S) - Avoid browser globals at import-time; feature-detect storage/crypto.
- [ ] **TypeScript identity types** (XS) - Export `IdentityContext`/`IdentitySnapshot` and keep snapshots JSON-serializable.

## Test Cases

### Happy Path

- **TC-001**: First payload includes device/session/pulse
- **TC-002**: Second payload increments `session_pulse` by 1
- **TC-003**: Single-event payload increments `session_pulse` once
- **TC-004**: `identity.user` omitted by default
- **TC-005**: `getIdentityForPayload()` returns immutable snapshot (mutations do not affect next payload)

### Error Cases

- **TC-010**: IdentityManager initialization throws internally => payload still built with degraded identity and diagnostics reason recorded
- **TC-011**: PayloadBuilder catches IdentityManager error and does not crash host app
- **TC-012**: Concurrent payload builds do not duplicate pulse increments

### Edge Cases

- **TC-020**: `session_pulse` starts at 0 and first payload uses 1 (or 0) consistently per spec choice, documented and stable
- **TC-021**: Rapid back-to-back builds produce strictly monotonic pulses
- **TC-022**: `session_pulse` overflow near `Number.MAX_SAFE_INTEGER` resets to 0 and emits diagnostic warning

### Performance Tests

- **TC-030**: Identity attachment adds <1ms p95 overhead to payload build in harness
- **TC-031**: No synchronous storage reads during payload build

### Privacy/Security Tests

- **TC-040**: Identity block never contains raw user identifiers (email/username) by default
- **TC-041**: Identity snapshot contains no secrets (api_key not present)

### Cross-Browser Tests

- **TC-050**: Works when `localStorage` is blocked/throws (identity still present with degraded behavior)
- **TC-051**: Works on Safari-like restricted environments (no crash, identity attached)
- **TC-052**: SSR/Node environment (`window` undefined) attaches in-memory identity and records capability reason

### Additional Coverage (Audit)

- **TC-EX-001**: US-1: Attach identity context to every payload works in default configuration without errors.
- **TC-EX-002**: US-1: Attach identity context to every payload works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-1: Attach identity context to every payload produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-1: Attach identity context to every payload throws; SDK degrades safely and records reason code.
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

- Increment pulse at the moment the payload is *constructed* so ordering remains meaningful even if transport queues/delays sends.
