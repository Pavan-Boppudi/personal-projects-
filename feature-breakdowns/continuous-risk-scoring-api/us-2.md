# US-2: Support `forceFlush` for action scoring

**Feature**: Continuous Risk Scoring API (Client)
**Size**: M
**Phase**: MVP
**Dependencies**: US-1

## Description

As a developer, I want to request an assessment for a critical action (e.g., login, transfer) with an option to flush pending telemetry first, so the assessment reflects the most recent behavior.

## Acceptance Criteria

- [ ] `getAssessment({ forceFlush: true })` triggers best-effort `kbio.flush()` before requesting assessment
- [ ] `getAssessment({ action: { name, id? } })` includes action metadata in the request
- [ ] Flush respects timeouts; assessment call proceeds with clear behavior when flush partially fails
- [ ] Flush + assessment avoids thundering herds (no concurrent flush storms)

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Define action options and request fields (XS)
  - `action.name` required, `action.id` optional
  - Map to wire fields: `action`, `action_timestamp_ms`

- [ ] Integrate with transport flush (M)
  - Call `Transport.flush({ timeoutMs })` when `forceFlush`
  - Add option: `flushTimeoutMs` or reuse `timeoutMs` with split budgeting

- [ ] Implement partial-failure semantics (S)
  - If flush fails, include `flush_status` in diagnostics (not in request unless required)
  - Continue assessment with recommended_action policy documented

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

- **TC-001**: `forceFlush=true` calls `flush()` before assessment request
- **TC-002**: Action name is included in request body
- **TC-003**: Action id is included when provided

### Error Cases

- **TC-010**: Flush times out => assessment still attempted; diagnostics record flush timeout
- **TC-011**: Flush reports partial failure => assessment still returns response if backend reachable
- **TC-012**: Invalid action name (empty/too long) => validation error without network call

### Edge Cases

- **TC-020**: Concurrent calls with `forceFlush=true` coalesce to a single in-flight flush
- **TC-021**: Action scoring requested while consent denied => returns `CONSENT_DENIED` without flushing

### Performance Tests

- **TC-030**: `forceFlush` does not block UI thread (async)

### Security Tests

- **TC-040**: Action metadata cannot inject headers or break request serialization

### Additional Coverage (Audit)

- **TC-EX-001**: US-2: Support `forceFlush` for action scoring works in default configuration without errors.
- **TC-EX-002**: US-2: Support `forceFlush` for action scoring works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-2: Support `forceFlush` for action scoring produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-2: Support `forceFlush` for action scoring throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-2: Support `forceFlush` for action scoring stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-2: Support `forceFlush` for action scoring (no DOM text, no clipboard, no secrets).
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

- Budgeting: prefer a smaller flush timeout so assessments still return quickly under failure conditions.
