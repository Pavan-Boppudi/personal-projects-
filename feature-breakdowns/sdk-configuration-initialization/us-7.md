# US-7: Init idempotency (double-init safe behavior)

**Feature**: SDK Configuration & Initialization
**Size**: M
**Phase**: MVP
**Dependencies**: US-1

## Description

As an integrator, I want calling `kbio.init()` twice to be safe and deterministic, so the SDK does not double-register listeners, double-start timers, or leak memory due to common SPA integration mistakes.

## Acceptance Criteria

- [ ] Second `kbio.init()` call has documented behavior (either no-op or merges config safely)
- [ ] No duplicate event listeners are registered on second init
- [ ] No duplicate transport timers or flush loops start on second init
- [ ] If second init is disallowed, it fails with a clear, actionable error without breaking the app
- [ ] Behavior is consistent across browsers and BFCache restore scenarios

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Implement SDK init state machine (M)
  - States: uninitialized → initializing → initialized → destroyed
  - Guard transitions and prevent double-start

- [ ] Add “init-once” guards to modules (S)
  - Collectors/transport/diagnostics should have internal started flags
  - Ensure repeated start calls are safe no-ops

- [ ] Add debug warning/diagnostic on re-init attempts (S)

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

- **TC-001**: First init succeeds and SDK enters initialized state
- **TC-002**: Second init (same config) does not duplicate listeners/timers

### Error Cases

- **TC-010**: Second init (different credentials) is rejected or ignored per policy; no partial reconfiguration of secrets
- **TC-011**: Second init called during initializing => queued/ignored deterministically; no race crashes

### Edge Cases

- **TC-020**: SPA re-render calls init again => no duplicated listeners
- **TC-021**: BFCache restore triggers lifecycle events => no duplicated timers
- **TC-022**: destroy then init again => allowed and clean (state resets)

### Performance Tests

- **TC-030**: Repeated init attempts do not grow memory or add long tasks

### Additional Coverage (Audit)

- **TC-EX-001**: US-7: Init idempotency (double-init safe behavior) works in default configuration without errors.
- **TC-EX-002**: US-7: Init idempotency (double-init safe behavior) works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-7: Init idempotency (double-init safe behavior) produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-7: Init idempotency (double-init safe behavior) throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-7: Init idempotency (double-init safe behavior) stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-7: Init idempotency (double-init safe behavior) (no DOM text, no clipboard, no secrets).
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

- This story is critical for real-world framework integrations where init may be called from multiple components.
