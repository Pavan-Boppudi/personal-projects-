# US-3: Session ID lifecycle and reset semantics

**Feature**: Session & Identity Management
**Size**: M
**Phase**: MVP
**Dependencies**: US-1

## Description

As a developer, I want a per-tab `session_id` with deterministic reset behavior, so sessions can be correlated reliably without cross-tab surprises.

## Acceptance Criteria

- [ ] `session_id` is generated once per tab/page lifetime as UUIDv4
- [ ] `session_id` resets on hard reload/new tab
- [ ] `kbio.reset()` clears session id and sets `session_pulse` back to 0
- [ ] Optionally mirror session id to `sessionStorage` best-effort (never required)
- [ ] Reset does not clear device id persistence (device id remains best-effort stable)

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Implement `SessionManager` (S)
  - Generate session id (UUIDv4) at init
  - Maintain `session_pulse` counter
  - Provide `resetSession()` API

- [ ] Add UUID generation strategy (S)
  - Prefer `crypto.randomUUID` or `crypto.getRandomValues` when available
  - Fallback to internal UUIDv4 generator and record diagnostic reason code

- [ ] Add optional sessionStorage mirror (S)
  - Best-effort write/read for debugging continuity across BFCache-like cases
  - Never depend on it for correctness

- [ ] Wire `kbio.reset()` to identity + buffers (M)
  - Clear session id + pulse
  - Clear buffers/queue per transport policy (integration with transport feature)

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
- [ ] **SSR/Node-safe guards** (S) - Avoid browser globals at import-time; feature-detect storage/crypto.

## Test Cases

### Happy Path

- **TC-001**: Init generates session id and pulse=0
- **TC-002**: Payload builds increment pulse from 0 upward
- **TC-003**: `kbio.reset()` changes session id and resets pulse to 0

### Error Cases

- **TC-010**: sessionStorage throws => still maintains in-memory session id and does not crash
- **TC-011**: reset during active capture does not throw and collectors continue under new session id

### Edge Cases

- **TC-020**: Calling `reset()` twice results in two different session ids
- **TC-021**: Calling `reset()` mid-queue does not re-send old payloads with new session id (queued payloads remain immutable)
- **TC-022**: Pulse increments remain monotonic within a session even with rapid flush calls
- **TC-023**: `crypto` APIs missing => fallback UUID generation used; reason recorded

### Performance Tests

- **TC-030**: reset operation completes quickly (<20ms) and does not create long tasks

### Privacy/Security Tests

- **TC-040**: reset does not attempt to read cookies/JWTs/DOM for identity

### Cross-Browser Tests

- **TC-050**: Works in browsers where `sessionStorage` is unavailable

### Additional Coverage (Audit)

- **TC-EX-001**: US-3: Session ID lifecycle and reset semantics works in default configuration without errors.
- **TC-EX-002**: US-3: Session ID lifecycle and reset semantics works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-3: Session ID lifecycle and reset semantics produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-3: Session ID lifecycle and reset semantics throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-3: Session ID lifecycle and reset semantics stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-3: Session ID lifecycle and reset semantics (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Treat “session” as per-tab by default; cross-tab correlation is via device id and server-side logic.
