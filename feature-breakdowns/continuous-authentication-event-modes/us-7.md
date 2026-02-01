# US-7: Collector Buffer Access APIs

**Feature**: Continuous Authentication & Event Modes
**Size**: S
**Phase**: MVP
**Dependencies**: None

## Description

Expose buffer access methods on KeyboardCollector and MouseCollector to enable PayloadBuilder and TransmissionManager to retrieve and clear collected data. Adds `getBufferedEvents()`, `getBufferedGestures()`, and `clearBuffer()` methods.

## Acceptance Criteria

- [ ] KeyboardCollector exposes `getBufferedEvents()` method
- [ ] KeyboardCollector exposes `clearBuffer()` method
- [ ] MouseCollector exposes `getBufferedGestures()` method
- [ ] MouseCollector exposes `clearBuffer()` method
- [ ] Methods return copies or references as appropriate
- [ ] Buffer access is thread-safe (if applicable)

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Add `getBufferedEvents()` to KeyboardCollector (S)
- [ ] Add `clearBuffer()` to KeyboardCollector (S)
- [ ] Add `getBufferedGestures()` to MouseCollector (S)
- [ ] Add `clearBuffer()` to MouseCollector (S)
- [ ] Add buffer state tracking (S)
- [ ] Add null/undefined safety checks (S)
- [ ] Document API contracts (XS)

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

- **TC-001**: Get buffered keyboard events
  - Given: 10 keystroke events collected
  - When: getBufferedEvents() called
  - Then: Returns array of 10 events

- **TC-002**: Get buffered mouse gestures
  - Given: 20 mouse gestures collected
  - When: getBufferedGestures() called
  - Then: Returns array of 20 gestures

- **TC-003**: Clear keyboard buffer
  - Given: Buffer has 50 events
  - When: clearBuffer() called
  - Then: Buffer length = 0

- **TC-004**: Clear mouse buffer
  - Given: Buffer has 100 gestures
  - When: clearBuffer() called
  - Then: Buffer length = 0

### Error Cases

- **TC-010**: Get empty keyboard buffer
  - Given: No events collected
  - When: getBufferedEvents() called
  - Then: Returns empty array (not null)

- **TC-011**: Get empty mouse buffer
  - Given: No gestures collected
  - When: getBufferedGestures() called
  - Then: Returns empty array (not null)

- **TC-012**: Clear already empty buffer
  - Given: Buffer empty
  - When: clearBuffer() called
  - Then: No errors, no-op

### Edge Cases

- **TC-020**: Get buffer returns copy (not reference)
  - Given: Buffer has events
  - When: getBufferedEvents() called and modified
  - Then: Original buffer unchanged

- **TC-021**: Multiple get calls return same data
  - Given: Buffer has events
  - When: getBufferedEvents() called twice
  - Then: Both return same data (buffer not cleared)

- **TC-022**: Clear then get returns empty
  - Given: Buffer has events
  - When: clearBuffer() then getBufferedEvents()
  - Then: Returns empty array

### Additional Coverage (Audit)

- **TC-EX-001**: US-7: Collector Buffer Access APIs works in default configuration without errors.
- **TC-EX-002**: US-7: Collector Buffer Access APIs works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-7: Collector Buffer Access APIs produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-7: Collector Buffer Access APIs throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-7: Collector Buffer Access APIs stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-7: Collector Buffer Access APIs (no DOM text, no clipboard, no secrets).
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

**KeyboardCollector:**
```typescript
class KeyboardCollector {
  private eventBuffer: KeystrokeEvent[] = [];

  getBufferedEvents(): KeystrokeEvent[] {
    return this.eventBuffer.slice(); // Return copy
  }

  clearBuffer(): void {
    this.eventBuffer = [];
  }
}
```

**MouseCollector:**
```typescript
class MouseCollector {
  private gestureBuffer: GestureTuple[] = [];

  getBufferedGestures(): GestureTuple[] {
    return this.gestureBuffer.slice(); // Return copy
  }

  clearBuffer(): void {
    this.gestureBuffer = [];
  }
}
```

## Related Stories

- **Blocks**: US-5 (payload builder needs these APIs)
- **Blocks**: US-6 (buffer lifecycle uses these APIs)
- **Blocked By**: None
