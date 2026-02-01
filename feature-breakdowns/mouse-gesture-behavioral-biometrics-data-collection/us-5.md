# US-5: Consent denied/unknown => zero capture

**Feature**: Mouse/Pointer Gesture Biometrics Data Collection
**Size**: S
**Phase**: MVP
**Dependencies**: Privacy

## Description

As a compliance officer, I need mouse telemetry to be fully blocked when consent is denied or unknown (based on configuration) so that the SDK collects and transmits zero pointer biometrics unless policy allows it.

## Acceptance Criteria

- [ ] If consent state is `denied`, collector captures **zero** mouse samples/gestures and `telemetry.mouse` is absent.
- [ ] If consent state is `unknown` and configuration treats unknown as denied, capture is also zero.
- [ ] If consent transitions from allowed → denied during a session:
  - in-memory buffers are cleared (no later flush of pre-denial data)
  - capture stops immediately
- [ ] Consent gating is applied at capture time (do not “collect then strip later”).
- [ ] Suppression counters explicitly record consent-based blocks without exposing user identifiers.

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

### Consent Gate Wiring

- [ ] **Define consent contract** (S) - Read from shared privacy module (e.g., `privacy.getConsentState()`).
- [ ] **Implement `shouldCollectMouse()`** (S) - True only when consent allows per config.
- [ ] **Apply gate in event handlers** (S) - Early return before any sampling/segmentation work.

### State Transitions

- [ ] **Subscribe to consent changes** (S) - Listener/callback from privacy layer.
- [ ] **Handle revoke** (S) - Clear ring buffers and partial gesture state; increment `suppressed.consent_denied`.
- [ ] **Handle grant** (S) - Resume capture cleanly; start a new batch/gesture state to avoid mixing.

### Diagnostics

- [ ] **Counters** (S) - `suppressed.consent_denied`, `suppressed.consent_unknown`, `mouse.capture_disabled`.
- [ ] **Reason codes** (S) - `consent_denied`, `consent_unknown_policy_block`, `consent_revoked_flush_discarded`.

### Integration & Hardening Additions

- [ ] **Wire config + defaults** (S) - Connect to config, validate inputs, and document defaults.
- [ ] **Diagnostics counters + reason codes** (S) - Add bounded counters and stable reason codes for degraded paths.
- [ ] **Fail-safe wrappers** (S) - Guard external API calls with safe wrappers/timeouts (where applicable).
- [ ] **Privacy/consent gating** (S) - Ensure capture-time suppression and tiering are enforced consistently.
- [ ] **Size/perf budgets** (S) - Ensure bounded memory/queue usage and hot-path work stays minimal.
- [ ] **Test harness coverage** (M) - Add/expand unit + integration tests for happy/error/edge/perf/privacy paths.
- [ ] **Docs + examples** (XS) - Update docs/readme snippets and include an integration example if relevant.

## Test Cases

### Blocked

- **TC-001**: consent=`denied`; generate pointer events; verify no samples and no `telemetry.mouse` in payload.
- **TC-002**: consent=`unknown` with “unknown=deny” policy; verify no capture.
- **TC-003**: suppression counters increment for denied/unknown blocks.

### Allowed

- **TC-010**: consent=`granted`; pointer activity produces tuples and payload includes `telemetry.mouse`.

### Transition Handling

- **TC-020**: Start granted; collect partial gesture; transition to denied; verify buffers cleared and no later flush includes pre-denial data.
- **TC-021**: Denied → granted; verify capture resumes and subsequent batches contain only post-grant telemetry.

### Robustness / Privacy

- **TC-030**: Verify consent block diagnostics do not include DOM selectors, coordinates, or user identifiers.

### Additional Coverage (Audit)

- **TC-EX-001**: US-5: Consent denied/unknown => zero capture works in default configuration without errors.
- **TC-EX-002**: US-5: Consent denied/unknown => zero capture works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-5: Consent denied/unknown => zero capture produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-5: Consent denied/unknown => zero capture throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-5: Consent denied/unknown => zero capture stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-5: Consent denied/unknown => zero capture (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).
- **TC-EX-050**: Keyboard-only navigation and default browser behaviors are unaffected (no preventDefault by default).
- **TC-EX-051**: Cross-browser behavior verified on Chrome/Firefox/Safari with graceful fallbacks.
- **TC-EX-060**: US-5: Consent denied/unknown => zero capture degraded-mode reason codes are stable and documented.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Consent gating must be the very first check in handlers to avoid doing unnecessary work and to guarantee “zero capture”.
