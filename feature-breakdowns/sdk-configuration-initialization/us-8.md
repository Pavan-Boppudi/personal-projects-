# US-8: Critical Actions Configuration

**Feature**: SDK Configuration & Initialization
**Size**: L
**Phase**: V1
**Dependencies**: US-1, US-5

## Description

As a developer, I want to configure `critical_actions` that trigger best-effort immediate transmission, so the backend can score high-risk actions using the latest buffered telemetry.

## Acceptance Criteria

- [ ] `critical_actions` accepts entries `{ name, selector, event?: 'click'|'submit' }`
- [ ] Invalid selectors must not crash the host app; they are skipped with a diagnostic warning
- [ ] A critical action triggers a `single_event` send or `kbio.flush()` best-effort (integration with transport)
- [ ] Action name is included in payload metadata (`action`) in single_event mode (schema integration)
- [ ] Listeners are attached only once (no duplication on re-init)

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Define CriticalAction type in config (XS)
- [ ] Validate critical_actions array entries (S)
  - name required
  - selector required (non-empty string)
  - event defaults to click when omitted (documented)

- [ ] Wire critical action listeners (M)
  - Attach event listeners for selector targets
  - Ensure passive/observational behavior (never preventDefault by default)
  - On trigger: invoke immediate send path

- [ ] Emit diagnostics events (S)
  - consent blocked, selector not found, invalid selector, send attempt result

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

- **TC-001**: click action triggers immediate send
- **TC-002**: submit action triggers immediate send
- **TC-003**: multiple critical actions configured work independently
- **TC-004**: action name appears in single_event payload metadata

### Error Cases

- **TC-010**: selector matches no element => no crash; diagnostic warning recorded
- **TC-011**: selector invalid syntax => skipped; diagnostic warning recorded; init succeeds

### Edge Cases

- **TC-020**: multiple triggers in quick succession => each produces a single_event send (or coalescing policy documented)
- **TC-021**: critical action triggered while consent denied => no send; diagnostic reason CONSENT_DENIED
- **TC-022**: critical action configured but transport in manual mode => still triggers best-effort flush/send

### Performance Tests

- **TC-030**: listener path adds negligible overhead to click/submit events

### Additional Coverage (Audit)

- **TC-EX-001**: US-8: Critical Actions Configuration works in default configuration without errors.
- **TC-EX-002**: US-8: Critical Actions Configuration works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-8: Critical Actions Configuration produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-8: Critical Actions Configuration throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-8: Critical Actions Configuration stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-8: Critical Actions Configuration (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Keep this strictly first-party: triggers only affect sending to configured endpoint.
