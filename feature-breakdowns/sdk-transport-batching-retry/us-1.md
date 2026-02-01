# US-1: Queue store + batching and periodic send

**Feature**: SDK Transport (Batching, Queueing, Retry, Backpressure)
**Size**: L
**Phase**: MVP
**Dependencies**: Payload builder

## Description

As a frontend developer, I want telemetry to be buffered, batched, and sent on a safe interval, so the SDK minimizes network overhead and remains reliable under real-world conditions.

## Acceptance Criteria

- [ ] Payloads are enqueued with stable `payload_id`, created_at, byte_size
- [ ] Queue is bounded by `max_queue_bytes` and `max_queue_age_ms`
- [ ] Transport sends on interval (`send_interval_ms`) when mode allows
- [ ] Queue drains oldest-first (best-effort ordering)
- [ ] Queue store supports `memory` and `indexeddb` backends with safe fallback

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Define queue entry model (S)
  - payload_id, created_at, byte_size, attempt_count, queued_at, last_error?

- [ ] Implement `QueueStore` interface (S)
  - `enqueue`, `peekOldest`, `dequeue`, `list`, `clear`, `getStats`

- [ ] Implement `MemoryQueueStore` (S)
  - Bounded list by bytes + age
  - Drop policy hooks (drop_oldest/drop_newest/halt)

- [ ] Implement `IndexedDbQueueStore` (M)
  - Open/upgrade schema
  - Bounded queries by oldest-first
  - Best-effort clear and error classification

- [ ] Implement `Transport` periodic scheduler (M)
  - Timer setup/teardown on init/destroy
  - Avoid duplicate timers across BFCache/rehydration paths

### Integration & Hardening Additions

- [ ] **Wire config + defaults** (S) - Connect to config, validate inputs, and document defaults.
- [ ] **Diagnostics counters + reason codes** (S) - Add bounded counters and stable reason codes for degraded paths.
- [ ] **Fail-safe wrappers** (S) - Guard external API calls with safe wrappers/timeouts (where applicable).
- [ ] **Privacy/consent gating** (S) - Ensure capture-time suppression and tiering are enforced consistently.
- [ ] **Size/perf budgets** (S) - Ensure bounded memory/queue usage and hot-path work stays minimal.
- [ ] **Test harness coverage** (M) - Add/expand unit + integration tests for happy/error/edge/perf/privacy paths.
- [ ] **Docs + examples** (XS) - Update docs/readme snippets and include an integration example if relevant.

## Test Cases

### Happy Path

- **TC-001**: Enqueue payload and send on interval successfully
- **TC-002**: Queue drains oldest-first
- **TC-003**: Memory store enforces max bytes by dropping oldest
- **TC-004**: IndexedDB store persists queue across reload (best-effort)

### Error Cases

- **TC-010**: IndexedDB unavailable => falls back to memory store without crash
- **TC-011**: Enqueue when queue full with drop_newest => newest rejected and diagnostic recorded
- **TC-012**: Enqueue when queue full with halt_collection => transport emits warning and stops accepting new payloads

### Edge Cases

- **TC-020**: Queue age cap drops entries older than max_queue_age_ms
- **TC-021**: Multiple enqueue calls in same tick preserve ordering semantics
- **TC-022**: Repeated init/destroy does not leave timers running

### Performance Tests

- **TC-030**: Enqueue is O(1) and does not allocate unbounded memory
- **TC-031**: IndexedDB operations are async and do not block main thread

### Security/Privacy Tests

- **TC-040**: Queue storage never writes api_key or secrets
- **TC-041**: Queue clear on optOut/reset removes persisted payloads best-effort

### Additional Coverage (Audit)

- **TC-EX-001**: US-1: Queue store + batching and periodic send works in default configuration without errors.
- **TC-EX-002**: US-1: Queue store + batching and periodic send works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-1: Queue store + batching and periodic send produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-1: Queue store + batching and periodic send throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-1: Queue store + batching and periodic send stays within budgets (no long tasks attributable to SDK).

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Treat IndexedDB as best-effort; capability matrix should report `indexed_db=false` with reason when blocked.
