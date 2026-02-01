# US-1: Fetch current session risk score

**Feature**: Continuous Risk Scoring API (Client)
**Size**: M
**Phase**: MVP
**Dependencies**: SDK init, Identity, Transport

## Description

As a frontend developer, I want a one-line API (`kbio.getRiskScore()` / `kbio.getAssessment()`) to fetch the current session’s risk decision, so I can implement step-up logic consistently.

## Acceptance Criteria

- [ ] `kbio.getRiskScore()` returns a Promise resolving to an integer 0..100
- [ ] `kbio.getAssessment()` returns a Promise resolving to a structured assessment object
- [ ] Requests include required identity context (`device_id`, `session_id`) and optional user hashes (if set)
- [ ] API enforces a client-side timeout (default 150ms) and returns structured errors
- [ ] No scoring logic runs in the browser; all scoring is backend

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Define assessment types (S)
  - `KbioAssessment` type with `score`, `decision`, `risk_level`, `assessment_id`, timestamps, optional `top_factors`
  - Wire-safe serialization rules for request body

- [ ] Implement `AssessmentClient` request flow (M)
  - Build request body: identity + optional action metadata + last payload ids (if available)
  - Add auth headers (api_key handling; ensure no logging)
  - Implement timeout wrapper

- [ ] Add SDK surface methods (S)
  - `getRiskScore(options?)` delegates to `getAssessment()` and returns `.score`
  - Ensure NOT_INITIALIZED error if called before `kbio.init()`

- [ ] Add structured error model (S)
  - Codes: `TIMEOUT`, `NETWORK`, `BACKEND_5XX`, `UNAUTHORIZED`, `CONSENT_DENIED`, `NOT_INITIALIZED`
  - Include `recommended_action` defaults (e.g., `CHALLENGE` on unexpected failures)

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

- **TC-001**: `getRiskScore()` returns numeric score from backend response
- **TC-002**: `getAssessment()` returns full structured object including `assessment_id`
- **TC-003**: Request includes `session_id` and `device_id`
- **TC-004**: If `identify()` set user hashes, request includes `identity.user`

### Error Cases

- **TC-010**: Called before init => `NOT_INITIALIZED` error with actionable message
- **TC-011**: Consent required but not granted => `CONSENT_DENIED` error
- **TC-012**: Backend 401 => `UNAUTHORIZED`, recommended_action=`DENY`
- **TC-013**: Backend 5xx => `BACKEND_5XX`, recommended_action=`CHALLENGE`
- **TC-014**: Network offline => `NETWORK`, recommended_action=`CHALLENGE`
- **TC-015**: Request exceeds timeout => `TIMEOUT`, recommended_action=`CHALLENGE`

### Edge Cases

- **TC-020**: Response missing optional fields (top_factors absent) still parses successfully
- **TC-021**: Response includes unknown fields => ignored safely
- **TC-022**: Score outside 0..100 => treated as protocol error and returns structured failure

### Performance Tests

- **TC-030**: Client-side timeout enforced without hanging Promise chain
- **TC-031**: Multiple score calls do not create excessive allocations (no unbounded growth)

### Security/Privacy Tests

- **TC-040**: api_key never appears in thrown error messages or diagnostics logs
- **TC-041**: No raw telemetry included in assessment request body (identity + references only)

### Additional Coverage (Audit)

- **TC-EX-001**: US-1: Fetch current session risk score works in default configuration without errors.
- **TC-EX-002**: US-1: Fetch current session risk score works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-1: Fetch current session risk score produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-1: Fetch current session risk score throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Keep request bodies small; prefer referencing last payload ids rather than embedding payload content.
