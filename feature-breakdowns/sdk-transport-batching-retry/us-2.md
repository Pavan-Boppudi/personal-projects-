# US-2: Retry and idempotent delivery semantics

**Feature**: SDK Transport (Batching, Queueing, Retry, Backpressure)
**Size**: M
**Phase**: MVP
**Dependencies**: US-1

## Description

As a developer, I want transient failures to be retried safely without duplicate processing, so the SDK resends the same payload id with exponential backoff + jitter and sets an idempotency header.

## Acceptance Criteria

- [ ] Retries resend the same `payload_id` (no regeneration)
- [ ] Requests include `X-Idempotency-Key: <payload_id>`
- [ ] Backoff is exponential with jitter and bounded by `max_delay_ms`
- [ ] 4xx (bad payload) is not retried; payload is dropped with diagnostic
- [ ] 429 respects Retry-After when present

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Implement retry policy (M)
  - max_attempts, base_delay_ms, max_delay_ms, jitter
  - classify retryable failures (network, 5xx, 429)

- [ ] Implement request sender wrapper (S)
  - per-request timeout
  - error sanitization (no raw payload dump)

- [ ] Add idempotency header plumbing (S)
  - Always set header on send attempts
  - Ensure header is not overwritten by customer code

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

- **TC-001**: Network failure triggers retry with increasing backoff
- **TC-002**: Retry includes same payload_id and same idempotency header
- **TC-003**: Success after retry dequeues payload

### Error Cases

- **TC-010**: 400 response => no retry; payload dropped; diagnostic recorded
- **TC-011**: 429 with Retry-After => delay honors header
- **TC-012**: max_attempts exceeded => payload remains queued or dropped per policy; diagnostic emitted

### Edge Cases

- **TC-020**: Jitter applied (delays vary) to avoid thundering herd
- **TC-021**: Retry timer cleared on destroy/pagehide

### Security Tests

- **TC-040**: Retries never create duplicate payload_ids
- **TC-041**: Errors stored in diagnostics are sanitized (no api_key, no raw payload)

### Additional Coverage (Audit)

- **TC-EX-001**: US-2: Retry and idempotent delivery semantics works in default configuration without errors.
- **TC-EX-002**: US-2: Retry and idempotent delivery semantics works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-2: Retry and idempotent delivery semantics produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-2: Retry and idempotent delivery semantics throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-2: Retry and idempotent delivery semantics stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-2: Retry and idempotent delivery semantics (no DOM text, no clipboard, no secrets).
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

- Backend dedupe is assumed; transport must still behave deterministically client-side.
