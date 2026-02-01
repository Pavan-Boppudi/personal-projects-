# US-2: Automatic Data Transmission on Timer

**Feature**: Continuous Authentication & Event Modes
**Size**: M
**Phase**: MVP
**Dependencies**: US-1 (Timer), US-5 (Payload Builder)

## Description

Implement automatic transmission of collected behavioral data when the continuous authentication timer fires. This includes collecting buffered data from all collectors, building the transmission payload, sending to backend, and clearing buffers on success.

## Acceptance Criteria

- [ ] When timer fires, transmission is triggered automatically
- [ ] All buffered data collected from keyboard, mouse, device collectors
- [ ] Transmission payload includes mode: 'continuous'
- [ ] Buffers cleared after successful transmission
- [ ] No transmission occurs when timer is paused
- [ ] Transmission includes identity context with session pulse

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Create `triggerTransmission()` method in TransmissionManager (S)
- [ ] Implement timer callback registration in ContinuousAuthController (XS)
- [ ] Add logic to collect data from all buffers (S)
- [ ] Integrate PayloadBuilder to construct transmission payload (S)
- [ ] Implement backend API call using Transmitter (S)
- [ ] Add buffer clearing logic on successful transmission (S)
- [ ] Add error handling for transmission failures (M)
- [ ] Implement transmission status tracking (S)
- [ ] Add console logging for transmission events (XS)
- [ ] Add transmission timestamp recording (XS)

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

- **TC-001**: Timer fires and triggers transmission
  - Given: Timer running with 5s interval, data collected
  - When: Timer fires
  - Then: Transmission triggered with all buffered data

- **TC-002**: Transmission includes keyboard data
  - Given: 10 keystroke events in buffer
  - When: Timer fires and transmission triggered
  - Then: Payload includes all 10 keystroke events

- **TC-003**: Transmission includes mouse data
  - Given: 20 mouse gestures in buffer
  - When: Timer fires and transmission triggered
  - Then: Payload includes all 20 mouse gestures

- **TC-004**: Transmission includes device fingerprint
  - Given: Device signals collected
  - When: Timer fires and transmission triggered
  - Then: Payload includes device fingerprint data

- **TC-005**: Transmission includes identity context
  - Given: Device ID, session ID available
  - When: Timer fires and transmission triggered
  - Then: Payload includes identityContext with device/session IDs

- **TC-006**: Payload mode set to 'continuous'
  - Given: Timer-triggered transmission
  - When: Payload built
  - Then: Payload.mode = 'continuous'

- **TC-007**: Buffers cleared after successful transmission
  - Given: Keyboard buffer has 50 events, mouse buffer has 30 gestures
  - When: Transmission succeeds (HTTP 200)
  - Then: Both buffers cleared (length = 0)

- **TC-008**: Multiple consecutive transmissions
  - Given: Timer with 3s interval
  - When: Timer fires at t=3s, t=6s, t=9s
  - Then: Three separate transmissions sent, each with fresh data

- **TC-009**: Transmission includes page context
  - Given: User on specific URL
  - When: Timer fires
  - Then: Payload includes current URL, title, referrer

- **TC-010**: Transmission timestamp recorded
  - Given: Timer fires at specific time
  - When: Transmission triggered
  - Then: transmissionTimestamp set to current Unix ms

### Error Cases

- **TC-020**: Transmission fails with network timeout
  - Given: Backend unreachable (timeout)
  - When: Transmission attempted
  - Then: Error logged, buffers NOT cleared

- **TC-021**: Transmission fails with HTTP 500
  - Given: Backend returns 500 error
  - When: Transmission attempted
  - Then: Error logged, buffers NOT cleared

- **TC-022**: Transmission fails with HTTP 401 (unauthorized)
  - Given: Invalid API key
  - When: Transmission attempted
  - Then: Error logged, timer stopped, buffers NOT cleared

- **TC-023**: Transmission fails with HTTP 429 (rate limited)
  - Given: Too many requests
  - When: Transmission attempted
  - Then: Error logged, buffers NOT cleared, backoff applied

- **TC-024**: Transmission when paused (should not send)
  - Given: Timer paused (isPaused = true)
  - When: Timer interval elapses
  - Then: No transmission attempted

- **TC-025**: Empty buffers (no data collected)
  - Given: Timer fires but no keyboard/mouse activity
  - When: Transmission triggered
  - Then: Payload sent with empty keyboard/mouse arrays

- **TC-026**: Payload serialization fails
  - Given: Buffers contain circular reference
  - When: JSON.stringify attempted
  - Then: Error logged, problematic data skipped

- **TC-027**: Transmitter.send() throws exception
  - Given: Unexpected error in send method
  - When: Transmission attempted
  - Then: Exception caught, logged, buffers preserved

### Edge Cases

- **TC-030**: First transmission after page load
  - Given: Page just loaded, 5s of data collected
  - When: First timer fires at t=5s
  - Then: Transmission includes all data from page load (pulse: 1)

- **TC-031**: Transmission with only keyboard data (no mouse)
  - Given: User only typed, no mouse movement
  - When: Timer fires
  - Then: Payload has keyboard array, mouse array empty/omitted

- **TC-032**: Transmission with only mouse data (no keyboard)
  - Given: User only moved mouse, no typing
  - When: Timer fires
  - Then: Payload has mouse array, keyboard array empty/omitted

- **TC-033**: Very large buffer (many events)
  - Given: Tab hidden for 5 minutes, 5000 events buffered
  - When: Timer fires after tab visible again
  - Then: All events transmitted (large payload)

- **TC-034**: Transmission during page unload
  - Given: User navigating away from page
  - When: Timer fires during unload
  - Then: Transmission may fail (acceptable), buffers not cleared

- **TC-035**: Consecutive transmissions with no new data
  - Given: Timer fires but user idle (no new events)
  - When: Timer fires again
  - Then: Empty payload sent (still includes identity context)

- **TC-036**: Transmission exactly at maximum payload size
  - Given: Buffered data at payload size limit
  - When: Transmission triggered
  - Then: Payload sent successfully without truncation

### Performance Tests

- **TC-040**: Transmission completes within 100ms
  - Given: Normal buffered data (~50 events)
  - When: Transmission triggered
  - Then: Total transmission time < 100ms

- **TC-041**: Payload size under 50KB for 10s collection
  - Given: 10 seconds of typical user activity
  - When: Transmission triggered
  - Then: Payload size < 50KB

- **TC-042**: Buffer clearing is immediate
  - Given: Large buffers (1000 events)
  - When: Transmission succeeds
  - Then: Buffers cleared in < 10ms

- **TC-043**: No memory leaks over 100 transmissions
  - Given: Timer running for extended period
  - When: 100 transmissions completed
  - Then: Memory usage stable (no leaks)

- **TC-044**: Concurrent transmissions don't block main thread
  - Given: Transmission in progress
  - When: User interacting with page
  - Then: UI remains responsive, no frame drops

### Security Tests

- **TC-050**: API key not included in payload body
  - Given: API key configured
  - When: Payload built
  - Then: API key sent via header only, not in body

- **TC-051**: No keystroke content in payload
  - Given: User typed sensitive data (password)
  - When: Transmission triggered
  - Then: Payload includes timing only, not key codes/content

- **TC-052**: Payload integrity (no tampering)
  - Given: Payload built
  - When: Inspect network request
  - Then: Payload matches expected structure, no external modifications

- **TC-053**: Session pulse cannot be tampered
  - Given: Session pulse managed server-side
  - When: Client attempts to modify pulse
  - Then: Server rejects invalid pulse sequence

### Network Tests

- **TC-060**: Transmission over slow network (3G)
  - Given: Network throttled to 3G speed
  - When: Transmission triggered
  - Then: Transmission completes successfully (may take longer)

- **TC-061**: Transmission with intermittent connectivity
  - Given: Network flaky (drops occasionally)
  - When: Multiple transmissions attempted
  - Then: Some succeed, some fail gracefully

- **TC-062**: Transmission payload compression
  - Given: Payload supports gzip compression
  - When: Transmission sent
  - Then: Payload compressed, size reduced ~60-70%

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

**Transmission Flow:**
```typescript
async triggerTransmission(source: 'timer' | 'event', action?: string): Promise<void> {
  const mode = source === 'timer' ? 'continuous' : 'single_event';

  try {
    // Build payload
    const payload = this.payloadBuilder.buildPayload(mode, action);

    // Send to backend
    await this.transmitter.send(payload);

    // Clear buffers on success
    this.clearBuffers();

    // Update last transmission time
    this.lastTransmissionTime = Date.now();

    console.log(`kbio: Transmission successful (mode: ${mode}, pulse: ${payload.identityContext.sessionPulse})`);
  } catch (error) {
    console.error(`kbio: Transmission failed (mode: ${mode})`, error);
    // Buffers NOT cleared - will retry on next interval
  }
}
```

**Buffer Clearing:**
```typescript
private clearBuffers(): void {
  KeyboardCollector.clearBuffer();
  MouseCollector.clearBuffer();
  // Device fingerprint not cleared (static signals)
}
```

**Error Handling:**
- Network errors: Log error, preserve buffers, retry on next interval
- HTTP 4xx errors: Log error, may stop timer (401), preserve buffers
- HTTP 5xx errors: Log error, preserve buffers, retry with backoff
- Serialization errors: Skip problematic data, send partial payload

## Related Stories

- **Blocks**: US-9 (retry logic builds on this)
- **Blocks**: US-10 (hybrid mode uses same transmission logic)
- **Blocked By**: US-1 (needs timer to trigger)
- **Blocked By**: US-5 (needs payload builder)
- **Related**: US-6 (buffer clearing is part of lifecycle)
