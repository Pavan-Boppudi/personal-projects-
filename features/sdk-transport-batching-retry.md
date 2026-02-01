# SDK Transport: Batching, Queueing, Retry, and Backpressure - JavaScript SDK

**Status:** Draft
**Priority:** Critical
**Owner:** kbio Engineering Team
**Created:** 2026-01-31
**Last Updated:** 2026-01-31

---

## Overview

### Summary

**A reliable, low-overhead transport layer** that batches telemetry, persists a queue for offline resilience, retries with exponential backoff, and enforces backpressure to protect app performance. This feature focuses on "collect relevant data effectively and efficiently" by ensuring:

- events are compact and batched
- network calls are minimized
- the SDK never overloads CPU/memory
- data delivery is robust under real-world networks

### Problem Statement

Telemetry collection is only valuable if it arrives reliably and safely. Without a proper transport layer:

- frequent small requests waste bandwidth and battery
- transient failures cause data loss or blocking behavior
- queues can grow unbounded, harming user experience
- apps cannot reason about flush semantics for critical actions

### Goals

**Primary Goals:**

1. **Batching**: Combine events into payload batches sized for low overhead.
2. **Queueing**: Persist queued payloads to survive reloads and offline periods (when allowed).
3. **Retry**: Exponential backoff with jitter; avoid thundering herds.
4. **Backpressure**: Hard caps on queue size; degradation policy when caps exceeded.
5. **Flush Semantics**: Provide `flush()` for critical actions and assessment requests.

**Secondary Goals:**

- Compress payloads when beneficial (configurable; must be safe for browsers)
- Provide per-customer tunables that remain safe by default

### Non-Goals

- Guaranteeing delivery in fully blocked-network environments
- Long-term local storage beyond a short queue window (privacy and performance)

---

## User Stories

### Primary User Story

**As a** frontend developer,
**I want** telemetry to be sent reliably with minimal network overhead,
**So that** my app remains fast and protected even on flaky connections.

### Additional User Stories

1. **As a** security engineer,
   **I want** reliable flushing on critical actions,
   **So that** risk assessments reflect the most recent behavior.

---

## Functional Requirements

### Core Functionality

#### 1. Transport Config

Add config:

- `transport.send_interval_ms` (default 10000)
- `transport.max_batch_bytes` (default 64_000)
- `transport.max_queue_bytes` (default 2_000_000)
- `transport.max_queue_age_ms` (default 30 * 60_000)
- `transport.retry`: { `max_attempts`: 3, `base_delay_ms`: 500, `max_delay_ms`: 10_000, `jitter`: true }
- `transport.queue_storage`: `'indexeddb' | 'memory' | 'disabled'`
- `transport.backpressure_policy`: `'drop_oldest' | 'drop_newest' | 'halt_collection'`

#### 2. Queue Model

Queue entries represent a payload envelope with:
- payload id
- created_at
- byte_size
- attempt_count
- last_error (optional)

#### 3. Sending

- Default: timer-based send every `send_interval_ms` (when enabled by event mode).
- Immediate send triggered by:
  - critical action
  - `flush()`
  - tab hidden / pagehide (best effort)

#### 3.1 Idempotency, Deduplication, and Ordering

- Every payload must have a stable `payload_id` (UUID) per envelope (see `features/sdk-data-payload-schema.md`).
- Retries must resend the *same* `payload_id` (idempotent retry).
- Transport must set an idempotency header:
  - `X-Idempotency-Key: <payload_id>`
- Backend is expected to dedupe by `payload_id` (duplicate submissions are ignored).
- Ordering is best-effort:
  - Send oldest-first from the queue
  - Include `identity.session_pulse` so the backend can sequence payloads per session even if delivery is delayed/out-of-order

#### 3.2 Best-Effort Delivery on Page Exit

- On `pagehide`/`visibilitychange`, attempt best-effort delivery using:
  - `navigator.sendBeacon` when available, otherwise `fetch({ keepalive: true })`
- Never block unload; if delivery cannot complete, leave the payload queued (when storage allows).

Important browser constraints:
- `fetch({ keepalive: true })` is intended for small, best-effort telemetry; browsers may drop requests.
- Keepalive requests have body-size constraints in practice (commonly ~64 KiB). Default `max_batch_bytes=64_000` is chosen to fit this envelope.
- `navigator.sendBeacon` also has practical payload size limits; use it for small payloads only.

Strategy:
- Prefer sending a compact "exit payload" (e.g., `mode=single_event` with minimal tier) rather than attempting to flush a huge backlog on unload.

#### 4. Flush

`kbio.flush({ timeoutMs?: number }): Promise<{ sent: number, failed: number }>`

Behavior:
- serializes current buffers into one payload (or multiple if max_batch_bytes exceeded)
- attempts to send queued payloads first (oldest-first)
- returns summary; does not throw on partial failure unless `throwOnFailure` option is set

#### 5. Backpressure

When queue exceeds `max_queue_bytes` or entries exceed `max_queue_age_ms`:

- `drop_oldest`: delete oldest until within cap
- `drop_newest`: refuse to enqueue newest payload(s)
- `halt_collection`: stop collectors and surface diagnostic warning (fail secure option)

Adaptive (recommended):
- When queue utilization exceeds 80% of `max_queue_bytes`, SDK should automatically reduce collection pressure:
  - switch to `privacy.collection_tier='minimal'` for the remainder of the page session (or until recovered)
  - reduce continuous send frequency (increase `send_interval_ms`)
  - continue emitting diagnostics so customers can detect chronic backpressure

#### 6. Optional: Service Worker / Background Sync Integration (Advanced)

If the host application already uses a Service Worker, the SDK may optionally integrate to improve offline delivery:
- enqueue payloads in IndexedDB
- request a Background Sync to flush the queue when connectivity returns

Constraints:
- Not all browsers support Background Sync reliably.
- The SDK must remain functional without a Service Worker.

---

## Technical Implementation

### Architecture Overview

Introduce:

- `Transport` orchestrator (timer, send, flush, hooks)
- `QueueStore` interface with implementations:
  - `IndexedDbQueueStore`
  - `MemoryQueueStore`
- `RequestSender` with:
  - fetch wrapper, timeouts, retries, circuit breaker

### Integration Points

**Integration: Continuous Authentication & Event Modes**
- Interaction Type: Extends
- Changes Required: Modes call Transport APIs rather than implementing retry/queue independently.
- Impact Assessment: High
- Backward Compatibility: Clarifies responsibilities; behavior should remain equivalent.

**Integration: Adaptive Sampling & Backpressure Controller**
- Interaction Type: Depends on
- Changes Required: transport exposes queue pressure metrics to controller; controller may adjust `send_interval_ms` and tier.
- Impact Assessment: Medium
- Backward Compatibility: Additive.

**Integration: Continuous Risk Scoring API**
- Interaction Type: Depends on
- Changes Required: `forceFlush` uses `kbio.flush()` and respects timeouts.
- Impact Assessment: High
- Backward Compatibility: Additive.

**Integration: Privacy, Consent, and Compliance Controls**
- Interaction Type: Depends on
- Changes Required: optOut/reset must clear queue; consent denied blocks sending and may clear queue.
- Impact Assessment: High
- Backward Compatibility: Behavior changes only under privacy controls.

**Integration: Cross-Browser Support**
- Interaction Type: Depends on
- Changes Required: queue storage falls back when IndexedDB unavailable.
- Impact Assessment: Medium
- Backward Compatibility: Additive.

---

## Edge Cases & Error Scenarios

1. **Offline for 30+ minutes**
   - Behavior: Queue grows until cap; apply backpressure policy.
2. **Backend returns 429**
   - Behavior: respect Retry-After if present; otherwise backoff; do not spin.
3. **Backend returns 400 (bad payload)**
   - Behavior: do not retry; drop payload; emit diagnostic event with payload id.
4. **Tab closes**
   - Behavior: best-effort `navigator.sendBeacon` if available; otherwise skip (never block unload).
5. **BFCache restore (back/forward navigation)**
   - Behavior: ensure timers/listeners are not duplicated; resume sending safely on `pageshow` (persisted).
6. **Multiple tabs flushing simultaneously**
   - Behavior: if multi-tab coordination is enabled, only leader flushes; others back off (see `features/session-identity-management.md`).
7. **CORS / mixed content / TLS errors**
   - Behavior: treat as non-retryable until config fixed; surface actionable diagnostics (endpoint misconfigured).

---

## Test Cases

### Unit Tests

**Test: Exponential backoff with jitter**
- Given: transient network failure
- When: send retries
- Then: delays increase and include jitter; max_attempts honored

**Test: Backpressure drop_oldest**
- Given: queue > max_queue_bytes
- When: enqueue new payload
- Then: oldest entries dropped until within cap; new payload present

**Test: Idempotent retry preserves payload_id**
- Given: a payload with payload_id=X fails to send
- When: transport retries
- Then: every retry uses the same payload_id=X and sets `X-Idempotency-Key: X`

**Test: Max batch bytes enforced**
- Given: serialized payload would exceed max_batch_bytes
- When: flush builds payload(s)
- Then: it splits into multiple payload envelopes, each <= max_batch_bytes, and preserves ordering metadata (session_pulse)

### Integration Tests

**Test: IndexedDB fallback**
- Given: indexedDB unavailable
- When: queue_storage=indexeddb
- Then: falls back to memory and records capability reason

**Test: Opt-out clears queue**
- Given: queued payloads exist
- When: user opts out (privacy control)
- Then: queue is cleared and future enqueues are blocked until opt-in

### Performance Tests

**Test: Transport overhead**
- Given: standard usage
- Then: no long tasks > 50ms attributable to transport; requests are batched

---

## Accessibility

- Transport must not block navigation or unload.
- Flush on `pagehide` must always be best-effort and non-blocking.
