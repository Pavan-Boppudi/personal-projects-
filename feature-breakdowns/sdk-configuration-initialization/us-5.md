# US-5: Transport configuration wiring (batching/retry/queue)

**Feature**: SDK Configuration & Initialization
**Size**: M
**Phase**: MVP
**Dependencies**: US-1

## Description

As a frontend developer integrating the kbio SDK, I want to configure the SDK transport behavior via `config.transport`, so I can control periodic sending, batching caps, queue bounds, and retry behavior without unsafe defaults or surprises.

This story is about **wiring and validation** of transport configuration into the SDK. The detailed transport behavior is specified in `features/sdk-transport-batching-retry.md`.

## Acceptance Criteria

- [ ] `config.transport.mode` supports `continuous | hybrid | manual` and is applied deterministically
- [ ] `config.transport.send_interval_ms` is validated (>= 1000ms) and applied to periodic send loops (when mode enables)
- [ ] `config.transport.max_batch_bytes` is validated (>= 10KB and <= 256KB) and applied to batching/splitting behavior
- [ ] `config.transport.max_queue_bytes` is validated and applied to backpressure behavior
- [ ] `config.transport.retry` (max_attempts/base_delay_ms/max_delay_ms) is validated and applied
- [ ] Transport configuration changes via `kbio.updateConfig({ transport: ... })` update behavior without duplicating timers
- [ ] Errors are privacy-safe (no api_key, no raw payload dumps) and surfaced via diagnostics

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Add `transport` block to `KbioConfig` types (S)
  - `mode?: 'continuous'|'hybrid'|'manual'`
  - `send_interval_ms?: number`
  - `max_batch_bytes?: number`
  - `max_queue_bytes?: number`
  - `retry?: { max_attempts?: number; base_delay_ms?: number; max_delay_ms?: number }`

- [ ] Implement validation for transport config (M)
  - Enforce bounds and required numeric types
  - Validate retry shape and non-negative delays

- [ ] Wire transport config into `Transport` initialization (M)
  - Ensure transport is configured before collectors begin buffering
  - Ensure init does not start duplicate timers

- [ ] Wire transport config updates (S)
  - Apply updated interval/retry policy deterministically
  - Do not allow updateConfig to change endpoint/api_key/app_id (see US-13)

- [ ] Add diagnostics surfaces (S)
  - Expose transport mode + current interval + queue utilization snapshot
  - Expose counters: queued/sent/failed

### Integration & Hardening Additions

- [ ] **Wire config + defaults** (S) - Connect to config, validate inputs, and document defaults.
- [ ] **Diagnostics counters + reason codes** (S) - Add bounded counters and stable reason codes for degraded paths.
- [ ] **Fail-safe wrappers** (S) - Guard external API calls with safe wrappers/timeouts (where applicable).
- [ ] **Privacy/consent gating** (S) - Ensure capture-time suppression and tiering are enforced consistently.
- [ ] **Size/perf budgets** (S) - Ensure bounded memory/queue usage and hot-path work stays minimal.
- [ ] **Test harness coverage** (M) - Add/expand unit + integration tests for happy/error/edge/perf/privacy paths.
- [ ] **Docs + examples** (XS) - Update docs/readme snippets and include an integration example if relevant.

## Test Cases

### Happy Path — Mode and Interval

- **TC-001**: `mode='continuous'` sends on `send_interval_ms`
- **TC-002**: `mode='manual'` does not start periodic send
- **TC-003**: `mode='hybrid'` starts periodic send and supports critical-action flush (integration)
- **TC-004**: Default `send_interval_ms` applies when omitted (documented default)

### Happy Path — Retry and Backoff

- **TC-010**: retry max_attempts applied (fails then stops retrying)
- **TC-011**: exponential backoff increases delay between attempts (bounded by max_delay_ms)
- **TC-012**: retries resend same payload_id (idempotent retry integration)

### Happy Path — Batching and Queue Bounds

- **TC-020**: payloads larger than max_batch_bytes are split (integration)
- **TC-021**: queue utilization computed and exposed via diagnostics
- **TC-022**: when queue exceeds max_queue_bytes, backpressure policy triggers (integration)

### Runtime Updates

- **TC-030**: updateConfig changes send_interval_ms without duplicating timers
- **TC-031**: updateConfig changes retry policy for subsequent sends
- **TC-032**: updateConfig changes mode from continuous→manual stops periodic sends
- **TC-033**: updateConfig changes mode from manual→continuous starts periodic sends once

### Validation Errors

- **TC-040**: send_interval_ms < 1000 => validation error
- **TC-041**: max_batch_bytes > 256KB => validation error
- **TC-042**: retry.max_attempts negative => validation error
- **TC-043**: retry.base_delay_ms NaN => validation error

### Edge Cases

- **TC-050**: init called twice does not start two transport loops (see US-7)
- **TC-051**: pagehide/visibilitychange flush hooks are registered once (integration)
- **TC-052**: transport config update while a send is in-flight does not crash; applies next cycle

### Security/Privacy Tests

- **TC-060**: api_key never appears in transport diagnostics/logs on errors
- **TC-061**: transport errors never include raw payload bodies by default

### Additional Coverage (Audit)

- **TC-EX-001**: US-5: Transport configuration wiring (batching/retry/queue) works in default configuration without errors.
- **TC-EX-002**: US-5: Transport configuration wiring (batching/retry/queue) works with feature explicitly enabled/disabled via config (if supported).

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Keep configuration wiring separate from transport mechanics; transport feature owns queue stores, request sender, retry logic.
