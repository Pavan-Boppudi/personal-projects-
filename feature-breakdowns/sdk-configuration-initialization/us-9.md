# US-9: Page/selector validation safety (no-throw)

**Feature**: SDK Configuration & Initialization
**Size**: M
**Phase**: V1
**Dependencies**: US-2

## Description

As an integrator, I want selector-based configuration (critical actions and redaction selectors) to be validated and handled safely, so invalid selectors never crash the app and failures are visible via diagnostics.

## Acceptance Criteria

- [ ] Invalid `critical_actions.selector` does not throw uncaught exceptions
- [ ] Invalid `privacy.redaction_selectors` do not crash; handled per validation policy
- [ ] Selector validation is deterministic and does not depend on DOM being “ready” (policy documented)
- [ ] Diagnostics indicate which selector entries were invalid and skipped

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Implement safe selector compilation/validation (M)
  - Try/catch around `document.querySelector`
  - Sanitized diagnostics for failures

- [ ] Implement “skip invalid entry” behavior (S)
  - Critical actions: skip entry and continue
  - Redaction selectors: skip selector and continue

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
- [ ] **Rate limiting/backpressure** (S) - Add caps and deterministic drop policy where high-volume data exists.

## Test Cases

### Happy Path

- **TC-001**: Valid selectors attach listeners / apply suppression as expected

### Error Cases

- **TC-010**: Invalid critical action selector => skipped and reported
- **TC-011**: Invalid redaction selector => skipped and reported

### Edge Cases

- **TC-020**: Selector valid syntax but element not found at init => listener attachment policy followed (e.g., lazy attach or warn)
- **TC-021**: SPA DOM changes after init => listener attachment remains stable (or documented re-scan policy)

### Security/Privacy Tests

- **TC-040**: Diagnostics does not include DOM text or raw HTML

### Additional Coverage (Audit)

- **TC-EX-001**: US-9: Page/selector validation safety (no-throw) works in default configuration without errors.
- **TC-EX-002**: US-9: Page/selector validation safety (no-throw) works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-9: Page/selector validation safety (no-throw) produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-9: Page/selector validation safety (no-throw) throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-9: Page/selector validation safety (no-throw) stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-9: Page/selector validation safety (no-throw) (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).
- **TC-EX-050**: Keyboard-only navigation and default browser behaviors are unaffected (no preventDefault by default).
- **TC-EX-051**: Cross-browser behavior verified on Chrome/Firefox/Safari with graceful fallbacks.
- **TC-EX-060**: US-9: Page/selector validation safety (no-throw) degraded-mode reason codes are stable and documented.
- **TC-EX-061**: US-9: Page/selector validation safety (no-throw) degraded-mode reason codes are stable and documented.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Prefer safe behavior over strict failure when dealing with optional selectors.
