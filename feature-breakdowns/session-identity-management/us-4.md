# US-4: Monotonic pulse ordering + gap visibility

**Feature**: Session & Identity Management
**Size**: S
**Phase**: MVP
**Dependencies**: US-1

## Description

As a fraud analyst, I want a monotonic `session_pulse` that increments once per payload build, so the backend can order payloads and detect gaps/dropped windows without relying on delivery order.

## Acceptance Criteria

- [ ] `identity.session_pulse` increments by exactly 1 per payload build (continuous and single_event)
- [ ] Pulse is included in every payload identity block
- [ ] Pulse increment happens at build-time (not at send-time)
- [ ] On overflow (`>= Number.MAX_SAFE_INTEGER`), pulse resets to 0 and emits a diagnostic warning
- [ ] SDK does not attempt to “repair” gaps; it reports and continues

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Implement pulse increment in IdentityManager (S)
  - Increment atomically at payload build

- [ ] Add overflow handling (S)
  - Reset to 0 and record diagnostic warning/counter

- [ ] Ensure thread-safe behavior under concurrent build calls (S)
  - Coalesce builds or serialize increment so no duplicates occur
  - Guard against async re-entrancy (microtask/await interleaving)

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

- **TC-001**: first payload pulse=0→1 (or 0) is consistent and documented
- **TC-002**: three payload builds produce strictly increasing pulses
- **TC-003**: single_event build increments pulse once

### Error Cases

- **TC-010**: concurrent build calls do not produce duplicate pulses
- **TC-011**: async/await interleaving during build does not double-increment pulse

### Edge Cases

- **TC-020**: overflow near MAX_SAFE_INTEGER resets to 0 and emits warning
- **TC-021**: out-of-order delivery still allows backend ordering by pulse

### Additional Coverage (Audit)

- **TC-EX-001**: US-4: Monotonic pulse ordering + gap visibility works in default configuration without errors.
- **TC-EX-002**: US-4: Monotonic pulse ordering + gap visibility works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-4: Monotonic pulse ordering + gap visibility produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-4: Monotonic pulse ordering + gap visibility throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-4: Monotonic pulse ordering + gap visibility stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-4: Monotonic pulse ordering + gap visibility (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).
- **TC-EX-050**: Keyboard-only navigation and default browser behaviors are unaffected (no preventDefault by default).
- **TC-EX-051**: Cross-browser behavior verified on Chrome/Firefox/Safari with graceful fallbacks.
- **TC-EX-060**: US-4: Monotonic pulse ordering + gap visibility degraded-mode reason codes are stable and documented.
- **TC-EX-061**: US-4: Monotonic pulse ordering + gap visibility degraded-mode reason codes are stable and documented.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Pulse is a correlation primitive, not a security guarantee; do not attempt client-side “integrity repair.”
