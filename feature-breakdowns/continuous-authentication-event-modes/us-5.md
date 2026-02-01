# US-5: Transmission Payload Builder

**Feature**: Continuous Authentication & Event Modes
**Size**: M
**Phase**: MVP
**Dependencies**: US-7 (Collector Buffer APIs)

## Description

Create a unified payload builder that collects data from all collectors (keyboard, mouse, device), adds identity context and metadata, and constructs the transmission payload. Supports both continuous and single_event modes with appropriate metadata fields.

## Acceptance Criteria

- [ ] Builds payload from all collector buffers
- [ ] Includes identity context (device, session, pulse)
- [ ] Includes page context (URL, title, referrer)
- [ ] Supports both 'continuous' and 'single_event' modes
- [ ] Adds action metadata for single_event mode
- [ ] Calculates collection duration
- [ ] Sets transmission timestamp
- [ ] Handles empty buffers gracefully

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Create `PayloadBuilder.ts` class (S)
- [ ] Implement `buildPayload(mode, action?)` method (M)
- [ ] Add identity context collection (call IdentityManager) (S)
- [ ] Add keyboard buffer collection (call KeyboardCollector.getBufferedEvents) (XS)
- [ ] Add mouse buffer collection (call MouseCollector.getBufferedGestures) (XS)
- [ ] Add device fingerprint collection (call DeviceFingerprintCollector.getSignals) (XS)
- [ ] Implement page context collection (URL, title, referrer) (S)
- [ ] Add collection duration calculation (S)
- [ ] Add mode-specific metadata (continuous vs single_event) (S)
- [ ] Add batch ID generation (S)
- [ ] Add transmission timestamp (XS)
- [ ] Handle empty buffers (omit or include empty arrays) (S)

## Test Cases

### Happy Path

- **TC-001**: Build payload with all data types
  - Given: Keyboard buffer has 10 events, mouse has 20 gestures, device signals available
  - When: buildPayload('continuous') called
  - Then: Payload includes keyboard, mouse, deviceFingerprint sections

- **TC-002**: Build continuous mode payload
  - Given: Mode = 'continuous'
  - When: buildPayload called
  - Then: Payload.mode = 'continuous', no action field

- **TC-003**: Build single_event mode payload
  - Given: Mode = 'single_event', action = 'login'
  - When: buildPayload called
  - Then: Payload.mode = 'single_event', payload.action = 'login'

- **TC-004**: Include identity context
  - Given: Device ID and session ID available
  - When: buildPayload called
  - Then: Payload.identityContext includes deviceId, sessionId, sessionPulse

- **TC-005**: Include page context
  - Given: Current page URL, title, referrer
  - When: buildPayload called
  - Then: Payload.pageContext includes url, title, referrer

- **TC-006**: Include transmission timestamp
  - Given: buildPayload called at specific time T
  - When: Payload built
  - Then: Payload.transmissionTimestamp ≈ T (within 10ms)

- **TC-007**: Calculate collection duration
  - Given: Last transmission at t=5000ms, current time t=15000ms
  - When: buildPayload called
  - Then: Payload.collectionDuration = 10000ms

- **TC-008**: Generate unique batch IDs
  - Given: Multiple payloads built
  - When: buildPayload called 3 times
  - Then: Each payload has unique keyboard.batchId and mouse.batchId

### Error Cases

- **TC-010**: Keyboard collector returns null/undefined
  - Given: KeyboardCollector.getBufferedEvents() returns null
  - When: buildPayload called
  - Then: Payload omits keyboard section or includes empty array

- **TC-011**: Mouse collector returns null/undefined
  - Given: MouseCollector.getBufferedGestures() returns null
  - When: buildPayload called
  - Then: Payload omits mouse section or includes empty array

- **TC-012**: Identity context unavailable
  - Given: IdentityManager.getIdentityContext() throws error
  - When: buildPayload called
  - Then: Error caught, default identity values used

- **TC-013**: Device fingerprint collection fails
  - Given: DeviceFingerprintCollector throws error
  - When: buildPayload called
  - Then: Payload built without deviceFingerprint section

- **TC-014**: Invalid mode parameter
  - Given: buildPayload('invalid_mode')
  - When: Payload built
  - Then: Default to 'continuous' or throw validation error

- **TC-015**: Page context unavailable (e.g., worker thread)
  - Given: window.location not available
  - When: buildPayload attempts to get page context
  - Then: Fallback values used or section omitted

### Edge Cases

- **TC-020**: Build payload with no keyboard data
  - Given: Keyboard buffer empty, mouse buffer has data
  - When: buildPayload called
  - Then: Payload has mouse section, keyboard section omitted or empty

- **TC-021**: Build payload with no mouse data
  - Given: Mouse buffer empty, keyboard buffer has data
  - When: buildPayload called
  - Then: Payload has keyboard section, mouse section omitted or empty

- **TC-022**: Build payload with no behavioral data at all
  - Given: All buffers empty (no keyboard, mouse activity)
  - When: buildPayload called
  - Then: Payload includes identity and page context only

- **TC-023**: Very first transmission (no previous transmission)
  - Given: First buildPayload call on page load
  - When: Calculate collection duration
  - Then: Duration = current time - page load time

- **TC-024**: Action name with special characters
  - Given: action = 'transfer_funds_$1000'
  - When: buildPayload('single_event', action) called
  - Then: Action name included as-is or sanitized

- **TC-025**: Very large buffers (1000s of events)
  - Given: Keyboard buffer has 5000 events
  - When: buildPayload called
  - Then: All events included in payload

- **TC-026**: Device fingerprint already sent (unchanged)
  - Given: Device fingerprint sent in previous transmission, signals unchanged
  - When: buildPayload called
  - Then: Device fingerprint omitted or marked as unchanged

### Performance Tests

- **TC-030**: Building payload is fast
  - Given: Normal buffer sizes (~50 keyboard, ~100 mouse)
  - When: buildPayload called
  - Then: Payload built in < 10ms

- **TC-031**: Large payload build time
  - Given: Large buffers (1000 keyboard, 2000 mouse)
  - When: buildPayload called
  - Then: Payload built in < 50ms

- **TC-032**: Batch ID generation is fast
  - Given: buildPayload called 100 times
  - When: Measure batch ID generation time
  - Then: Each generation < 1ms

- **TC-033**: No memory leaks during payload build
  - Given: buildPayload called 1000 times
  - When: Monitor memory usage
  - Then: Memory remains stable, no leaks

### Serialization Tests

- **TC-040**: Payload serializes to valid JSON
  - Given: Payload built with all data types
  - When: JSON.stringify(payload)
  - Then: Serialization succeeds, no errors

- **TC-041**: Serialized payload size reasonable
  - Given: 10 seconds of typical data
  - When: Payload serialized
  - Then: Size < 50KB

- **TC-042**: No circular references in payload
  - Given: Payload built
  - When: Check for circular references
  - Then: None found, JSON serialization safe

- **TC-043**: Special characters handled correctly
  - Given: Page title contains unicode/emoji
  - When: Payload built and serialized
  - Then: Characters properly encoded

### Integration Tests

- **TC-050**: Payload consumed by Transmitter successfully
  - Given: Payload built
  - When: Passed to Transmitter.send()
  - Then: Transmitter accepts and sends payload

- **TC-051**: Backend can deserialize payload
  - Given: Payload serialized and sent
  - When: Backend receives
  - Then: Payload deserializes successfully, all fields accessible

- **TC-052**: Payload structure matches API spec
  - Given: Payload built
  - When: Validate against API schema
  - Then: All required fields present, types correct

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

**PayloadBuilder Class:**
```typescript
class PayloadBuilder {
  private lastTransmissionTime: number = Date.now();

  buildPayload(
    mode: 'continuous' | 'single_event',
    action?: string
  ): TransmissionPayload {
    // Get identity context (increments session pulse)
    const identityContext = IdentityManager.getIdentityContext();

    // Collect buffered data
    const keystrokes = KeyboardCollector.getBufferedEvents() || [];
    const gestures = MouseCollector.getBufferedGestures() || [];
    const deviceSignals = DeviceFingerprintCollector.getSignals();

    // Calculate collection duration
    const collectionDuration = Date.now() - this.lastTransmissionTime;

    // Build base payload
    const payload: TransmissionPayload = {
      identityContext,
      mode,
      pageContext: this.getPageContext(),
      transmissionTimestamp: Date.now(),
      collectionDuration
    };

    // Add action metadata for single_event mode
    if (mode === 'single_event' && action) {
      payload.action = action;
      payload.actionTimestamp = Date.now();
    }

    // Add keyboard data if available
    if (keystrokes.length > 0) {
      payload.keyboard = {
        batchId: this.generateBatchId(),
        keystrokes: keystrokes
      };
    }

    // Add mouse data if available
    if (gestures.length > 0) {
      payload.mouse = {
        batchId: this.generateBatchId(),
        gestures: gestures,
        batchAggregates: MouseCollector.calculateBatchAggregates(gestures)
      };
    }

    // Add device fingerprint if available
    if (deviceSignals) {
      payload.deviceFingerprint = {
        fingerprintId: DeviceFingerprintCollector.getFingerprintId(),
        signals: deviceSignals
      };
    }

    return payload;
  }

  private getPageContext(): PageContext {
    return {
      url: window.location.href,
      title: document.title,
      referrer: document.referrer,
      loadedAt: performance.timing.navigationStart
    };
  }

  private generateBatchId(): string {
    return `batch-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  setLastTransmissionTime(time: number): void {
    this.lastTransmissionTime = time;
  }
}
```

**Payload Interface:**
```typescript
interface TransmissionPayload {
  identityContext: IdentityContext;
  mode: 'continuous' | 'single_event';
  action?: string;
  actionTimestamp?: number;
  pageContext: PageContext;
  keyboard?: KeyboardBatch;
  mouse?: MouseBatch;
  deviceFingerprint?: DeviceFingerprint;
  transmissionTimestamp: number;
  collectionDuration: number;
}
```

**Considerations:**
- Update lastTransmissionTime after successful transmission
- Handle collector APIs returning null/undefined gracefully
- Omit optional sections if no data available (reduces payload size)
- Ensure batch IDs are unique across concurrent payloads

## Related Stories

- **Blocks**: US-2 (continuous auth uses payload builder)
- **Blocks**: US-4 (single event uses payload builder)
- **Blocked By**: US-7 (needs buffer access APIs)
- **Related**: US-11 (session pulse managed during payload build)
- **Related**: US-12 (mode identification set during build)
