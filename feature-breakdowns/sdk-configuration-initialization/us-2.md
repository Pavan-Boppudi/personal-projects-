# US-2: Configuration Validation (exact error messages)

**Feature**: SDK Configuration & Initialization
**Size**: M
**Phase**: MVP
**Dependencies**: US-1

## Description

As a developer, I want the SDK to validate config inputs and return clear, actionable errors (including exact required messages for core fields), so integration mistakes are caught immediately and safely.

## Acceptance Criteria

- [ ] Required field errors match spec exactly:
  - `kbio: app_id is required and must be a non-empty string`
  - `kbio: api_key is required and must be a non-empty string`
  - `kbio: endpoint is required and must be a non-empty string`
- [ ] Validates `endpoint` is a valid URL string; warns or errors on non-https in production builds (policy documented)
- [ ] Validates `transport.send_interval_ms >= 1000`
- [ ] Validates `transport.max_batch_bytes` within safe bounds (<=256KB hard cap; >=10KB minimum)
- [ ] Validates `critical_actions` shape and selector syntax without crashing the app
- [ ] Validates `privacy.redaction_selectors` selector syntax without crashing the app
- [ ] Validation happens before collectors attach listeners or transport starts sending

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Implement ConfigValidator (M)
  - Validate required fields with exact messages
  - Validate nested blocks: privacy/collectors/transport/critical_actions/diagnostics/compatibility
  - Return structured, developer-friendly errors

- [ ] Implement selector validation utilities (S)
  - Validate CSS selector syntax via `document.querySelector` in try/catch
  - Treat invalid selectors as validation errors for `critical_actions.selector`
  - Treat invalid `redaction_selectors` as validation errors or safe ignores (policy documented consistently)

- [ ] Implement numeric bounds validation (S)
  - send_interval_ms >= 1000
  - max_batch_bytes between [10KB, 256KB]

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

- **TC-001**: Valid minimal config passes validation
- **TC-002**: Valid recommended config passes validation
- **TC-003**: Valid critical_actions selectors pass validation
- **TC-004**: Valid redaction selectors pass validation

### Error Cases — Required Fields

- **TC-010**: Missing app_id => exact error message
- **TC-011**: Missing api_key => exact error message
- **TC-012**: Missing endpoint => exact error message
- **TC-013**: app_id empty string => exact error message
- **TC-014**: api_key empty string => exact error message
- **TC-015**: endpoint empty string => exact error message

### Error Cases — Transport Bounds

- **TC-020**: send_interval_ms < 1000 => validation error
- **TC-021**: max_batch_bytes < 10KB => validation error
- **TC-022**: max_batch_bytes > 256KB => validation error

### Error Cases — Selector Validation

- **TC-030**: Invalid critical_actions selector syntax => validation error
- **TC-031**: critical_actions entry missing name => validation error
- **TC-032**: redaction selector invalid syntax => handled per policy (error or ignore with diagnostic)

### Edge Cases

- **TC-040**: Validation does not access storage APIs (no localStorage/IDB reads)
- **TC-041**: Validation does not log api_key

### Additional Coverage (Audit)

- **TC-EX-001**: US-2: Configuration Validation (exact error messages) works in default configuration without errors.
- **TC-EX-002**: US-2: Configuration Validation (exact error messages) works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-2: Configuration Validation (exact error messages) produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-2: Configuration Validation (exact error messages) throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Prefer failing fast for malformed config, but do not crash on benign selector issues: keep behavior deterministic and documented.
