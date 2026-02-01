# US-5: Diagnostics counters and health impact

**Feature**: SDK Custom Events & Extensions
**Size**: S
**Phase**: MVP
**Dependencies**: Diagnostics

## Description

As a developer and security engineer, I want privacy-safe diagnostics counters for custom events (captured/dropped/filtered), so I can audit what was accepted and detect misconfiguration (e.g., drops due to rate limits or denylist).

## Acceptance Criteria

- [ ] Diagnostics include app-event counters:
  - captured events
  - dropped due to rate limit
  - dropped due to denylist key/value
  - dropped due to consent gating
  - dropped due to allowlist (if configured)
- [ ] Health can report `degraded` when chronic drops occur (policy documented)
- [ ] Counters and health reasons contain no secrets and no raw event props
- [ ] Diagnostics overhead is bounded (no unbounded maps keyed by arbitrary user input)

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Define counter names and increment points (S)
  - Increment counters in a single place (AppEventManager) to avoid double counting

- [ ] Expose counters via `kbio.getDiagnostics()` (S)
  - Include only aggregate integers

- [ ] Map counters into `kbio.health()` status/reasons (S)
  - Example reason: `app_events_dropped_rate_limit`
  - Add thresholds (e.g., >10% dropped in last N minutes) with bounded sliding window

- [ ] Emit optional events (S)
  - `warning` when drops exceed threshold (debug-only)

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

- **TC-001**: Captured events increment `app_events.captured`
- **TC-002**: Rate limit drops increment `integrity.dropped_counts.app` and diagnostics counter
- **TC-003**: Denylist drops increment `app_events.dropped_sensitive_key/value`

### Error Cases

- **TC-010**: Diagnostics collection never throws even if internal counter increments fail (safe default 0)

### Edge Cases

- **TC-020**: High volume of drops does not increase memory (bounded window)
- **TC-021**: health() returns degraded when drop ratio exceeds threshold
- **TC-022**: health() returns ok when drops are 0 or below threshold

### Security/Privacy Tests

- **TC-040**: Diagnostics snapshot contains no event props and no api_key
- **TC-041**: Error messages for drops do not include sensitive values (e.g., emails)

### Additional Coverage (Audit)

- **TC-EX-001**: US-5: Diagnostics counters and health impact works in default configuration without errors.
- **TC-EX-002**: US-5: Diagnostics counters and health impact works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-5: Diagnostics counters and health impact produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-5: Diagnostics counters and health impact throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-5: Diagnostics counters and health impact stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-5: Diagnostics counters and health impact (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).
- **TC-EX-050**: Keyboard-only navigation and default browser behaviors are unaffected (no preventDefault by default).

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Diagnostics should enable auditing without creating a new side-channel of sensitive data.
