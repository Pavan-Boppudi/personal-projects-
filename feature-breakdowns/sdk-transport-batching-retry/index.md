# Feature: SDK Transport (Batching, Queueing, Retry, Backpressure)

**Feature ID**: sdk-transport-batching-retry

## Overview

Reliable, low-overhead transport that batches telemetry, persists a bounded queue (when allowed), retries with exponential backoff + jitter, supports `flush()` for critical actions, and enforces backpressure to protect app performance.

## Summary
- **Total User Stories**: 12
- **Total Technical Tasks**: 130+
- **Total Test Cases**: 360+
- **Estimated Complexity**: 10-15 days

## Phase Breakdown
- **MVP**: 7 stories, ~7-9 days
- **V1**: 4 stories, ~3-5 days
- **V2**: 1 story, ~1 day

## User Stories

### MVP Phase

- [US-1: Queue store + batching and periodic send](us-1.md) (Size: L, Deps: Payload builder)
- [US-2: Retry and idempotent delivery semantics](us-2.md) (Size: M, Deps: US-1)
- [US-3: Flush semantics + page-exit delivery](us-3.md) (Size: L, Deps: US-1)
- [US-4: Backpressure policies](us-4.md) (Size: M, Deps: US-1)
- [US-5: Queue metadata on the wire](us-5.md) (Size: S, Deps: US-1)
- [US-6: Compression](us-6.md) (Size: S, Deps: US-1)
- [US-7: Circuit breaker for repeated send failures](us-7.md) (Size: S, Deps: US-2)

### V1 Phase

- [US-8: Retry-After + 429 handling hardening](us-8.md) (Size: S, Deps: US-2)
- [US-9: Offline detection + send deferral](us-9.md) (Size: S, Deps: US-1)
- [US-10: Manual mode / transport mode matrix](us-10.md) (Size: M, Deps: Event modes)
- [US-11: Service worker / background sync optional integration](us-11.md) (Size: M, Deps: US-1)

### V2 Phase

- [US-12: Advanced queue compaction](us-12.md) (Size: M, Deps: US-4)

## Dependency Graph

### Level 0
- US-1

### Level 1
- US-2, US-3, US-4, US-5

### Level 2
- US-6, US-7

### Level 3
- US-8, US-9, US-10, US-11

### Level 4
- US-12

## Technical Architecture

### New Components (Proposed)
- `src/transport/Transport.ts` - orchestrates timers, sending, flush hooks
- `src/transport/QueueStore.ts` - interface + implementations (`IndexedDbQueueStore`, `MemoryQueueStore`)
- `src/transport/RequestSender.ts` - fetch wrapper, timeouts, retries, circuit breaker

### Modified Components (Proposed)
- Payload builder: supplies envelopes and byte size estimates
- Diagnostics: records send/queue counters + last errors (sanitized)
