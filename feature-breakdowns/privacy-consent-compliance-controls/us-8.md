# US-8: Respect DNT/GPC privacy signals

**Feature**: Privacy, Consent, and Compliance Controls
**Size**: M
**Phase**: V1
**Dependencies**: US-1

## Description

As a privacy officer, I want the SDK to respect browser/user privacy signals (Do Not Track / Global Privacy Control) when enabled via config, so the SDK behaves conservatively in privacy-forward environments.

## Acceptance Criteria

- [ ] When `privacy.respect_privacy_signals=true`, the SDK detects:
  - DNT via `navigator.doNotTrack`, and conservative fallbacks (`window.doNotTrack`, `navigator.msDoNotTrack`)
  - GPC via `navigator.globalPrivacyControl === true`
- [ ] When signal indicates enabled, SDK treats consent as denied unless explicitly overridden by customer policy (documented)
- [ ] Observed signals are included in privacy audit record (`privacy.privacy_signals`)
- [ ] Detection never throws uncaught exceptions and never triggers permission prompts

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Implement conservative DNT detection utility (S)
  - Interpret `"1"` as enabled; treat other values as disabled

- [ ] Implement GPC detection utility (XS)

- [ ] Integrate signals into consent gating decision (M)
  - Apply only when respect_privacy_signals enabled
  - Record override reason codes when customer policy overrides

- [ ] Add audit record integration (S)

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

- **TC-001**: DNT enabled => treated as consent denied (when respect_privacy_signals=true)
- **TC-002**: GPC enabled => treated as consent denied (when respect_privacy_signals=true)
- **TC-003**: Signals included in privacy audit record

### Error Cases

- **TC-010**: navigator/global variants missing => no crash; signals default false

### Edge Cases

- **TC-020**: DNT exposes `"1"` as string => enabled
- **TC-021**: DNT exposes `"0"`/null/undefined => disabled
- **TC-022**: respect_privacy_signals=false => signals do not gate consent (but may still be recorded if desired)

### Security/Privacy Tests

- **TC-040**: signal detection does not read cookies/localStorage/JWTs

### Additional Coverage (Audit)

- **TC-EX-001**: US-8: Respect DNT/GPC privacy signals works in default configuration without errors.
- **TC-EX-002**: US-8: Respect DNT/GPC privacy signals works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-8: Respect DNT/GPC privacy signals produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-8: Respect DNT/GPC privacy signals throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-8: Respect DNT/GPC privacy signals stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-8: Respect DNT/GPC privacy signals (no DOM text, no clipboard, no secrets).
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

- Use conservative interpretation: if unsure and strict mode desired, treat as enabled.
