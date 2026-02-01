# US-4: Consistent error + `recommended_action` model

**Feature**: Continuous Risk Scoring API (Client)
**Size**: S
**Phase**: MVP
**Dependencies**: US-1

## Description

As a product/security engineer, I want a consistent structured error model (codes + actionable guidance), so apps can implement fail-secure behavior during outages and integration mistakes without guesswork.

## Acceptance Criteria

- [ ] Assessment APIs return structured errors with:
  - `code` (`TIMEOUT`, `NETWORK`, `BACKEND_5XX`, `UNAUTHORIZED`, `CONSENT_DENIED`, `NOT_INITIALIZED`)
  - `message` (actionable for developers)
  - `recommended_action` (`CHALLENGE`, `DENY`, `ALLOW`, `RETRY`)
- [ ] Default fail-secure behavior: unexpected failures recommend `CHALLENGE`
- [ ] Errors never include api_key or raw payload bodies
- [ ] Error model is used consistently across `getRiskScore()` and `getAssessment()`

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Define error types (S)
  - `KbioAssessmentError` with code/message/recommended_action

- [ ] Map failure sources to codes (M)
  - fetch timeout => TIMEOUT
  - offline/network exception => NETWORK
  - 5xx => BACKEND_5XX
  - 401/403 => UNAUTHORIZED
  - consent gating => CONSENT_DENIED
  - pre-init => NOT_INITIALIZED

- [ ] Add configuration overrides (optional) (S)
  - allow customers to set default recommended_action policies per code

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

- **TC-001**: TIMEOUT maps to recommended_action=CHALLENGE
- **TC-002**: NETWORK maps to recommended_action=CHALLENGE
- **TC-003**: UNAUTHORIZED maps to recommended_action=DENY
- **TC-004**: CONSENT_DENIED maps to recommended_action=RETRY or DENY per policy (documented)
- **TC-005**: NOT_INITIALIZED error message is actionable
- **TC-006**: api_key never appears in any error string

### Additional Coverage (Audit)

- **TC-EX-001**: US-4: Consistent error + `recommended_action` model works in default configuration without errors.
- **TC-EX-002**: US-4: Consistent error + `recommended_action` model works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-4: Consistent error + `recommended_action` model produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-4: Consistent error + `recommended_action` model throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-4: Consistent error + `recommended_action` model stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-4: Consistent error + `recommended_action` model (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).
- **TC-EX-050**: Keyboard-only navigation and default browser behaviors are unaffected (no preventDefault by default).
- **TC-EX-051**: Cross-browser behavior verified on Chrome/Firefox/Safari with graceful fallbacks.
- **TC-EX-060**: US-4: Consistent error + `recommended_action` model degraded-mode reason codes are stable and documented.
- **TC-EX-061**: US-4: Consistent error + `recommended_action` model degraded-mode reason codes are stable and documented.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Keep errors stable; downstream apps will branch on error codes.
