# US-6: Buffer Lifecycle Management

**Feature**: Continuous Authentication & Event Modes
**Size**: S
**Phase**: MVP
**Dependencies**: US-7 (Collector Buffer APIs)

## Description

Manage the lifecycle of data collection buffers including clearing after successful transmission, preserving on failure, and tracking buffer state. Ensures data integrity and prevents duplicate transmissions.

## Acceptance Criteria

- [ ] Buffers cleared after successful transmission
- [ ] Buffers preserved after failed transmission
- [ ] No data loss between transmissions
- [ ] No duplicate data in consecutive transmissions
- [ ] Buffer state tracked correctly
- [ ] Clearing is atomic (all or nothing)

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Implement `clearBuffers()` method in TransmissionManager (S)
- [ ] Call KeyboardCollector.clearBuffer() (XS)
- [ ] Call MouseCollector.clearBuffer() (XS)
- [ ] Add buffer clearing after successful transmission (XS)
- [ ] Skip buffer clearing after failed transmission (XS)
- [ ] Add buffer state validation before clearing (S)
- [ ] Implement atomic clearing (all buffers or none) (S)
- [ ] Add logging for buffer lifecycle events (XS)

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

- **TC-001**: Buffers cleared after successful transmission
  - Given: Transmission succeeds (HTTP 200)
  - When: Transmission complete
  - Then: All buffers cleared (keyboard, mouse)

- **TC-002**: Fresh data collection after buffer clear
  - Given: Buffers just cleared
  - When: User types and moves mouse
  - Then: New events collected in fresh buffers

- **TC-003**: No duplicate data across transmissions
  - Given: Transmission at t=10s includes events 1-50
  - When: Transmission at t=20s
  - Then: Includes only events 51-100 (no duplicates)

### Error Cases

- **TC-010**: Buffers preserved on transmission failure
  - Given: Transmission fails (network error)
  - When: Transmission complete
  - Then: Buffers NOT cleared, data preserved

- **TC-011**: Buffers preserved on HTTP 500
  - Given: Transmission fails (server error)
  - When: Transmission complete
  - Then: Buffers NOT cleared

- **TC-012**: Retry includes previously failed data
  - Given: Transmission failed at t=10s with events 1-50
  - When: Retry at t=20s succeeds
  - Then: Transmission includes events 1-70 (original + new)

### Edge Cases

- **TC-020**: Clearing empty buffers
  - Given: Buffers already empty
  - When: clearBuffers() called
  - Then: No errors, no-op

- **TC-021**: Atomic clearing (all or nothing)
  - Given: One buffer clear fails
  - When: clearBuffers() called
  - Then: Either all cleared or all preserved (atomic)

- **TC-022**: Concurrent clear operations
  - Given: Two clear requests at same time
  - When: Both execute
  - Then: Buffers cleared once, no race condition

### Additional Coverage (Audit)

- **TC-EX-001**: US-6: Buffer Lifecycle Management works in default configuration without errors.
- **TC-EX-002**: US-6: Buffer Lifecycle Management works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-6: Buffer Lifecycle Management produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-6: Buffer Lifecycle Management throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-6: Buffer Lifecycle Management stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-6: Buffer Lifecycle Management (no DOM text, no clipboard, no secrets).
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

**Buffer Clearing Logic:**
```typescript
private clearBuffers(): void {
  try {
    KeyboardCollector.clearBuffer();
    MouseCollector.clearBuffer();
    console.log('kbio: Buffers cleared');
  } catch (error) {
    console.error('kbio: Failed to clear buffers', error);
    // May need to retry or log critical error
  }
}
```

**Call Site (in triggerTransmission):**
```typescript
try {
  await this.transmitter.send(payload);
  this.clearBuffers();  // Only on success
  this.lastTransmissionTime = Date.now();
} catch (error) {
  console.error('kbio: Transmission failed', error);
  // Buffers NOT cleared - preserved for retry
}
```

## Related Stories

- **Blocked By**: US-7 (needs clearBuffer APIs)
- **Related**: US-2, US-4 (buffer clearing called after transmissions)
- **Related**: US-9 (retry logic depends on buffer preservation)
