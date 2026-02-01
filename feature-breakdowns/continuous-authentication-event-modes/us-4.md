# US-4: Single Event Data Transmission

**Feature**: Continuous Authentication & Event Modes
**Size**: M
**Phase**: MVP
**Dependencies**: US-3 (Event Listeners), US-5 (Payload Builder)

## Description

Implement event-triggered data transmission when critical user actions occur. Unlike continuous mode, this collects data passively and only transmits when a configured action (login, signup, transfer) is triggered. Transmission includes ALL behavioral data collected since page load or last transmission.

## Acceptance Criteria

- [ ] Transmission triggered when critical action occurs
- [ ] Payload includes mode: 'single_event'
- [ ] Payload includes action name that triggered transmission
- [ ] Payload includes actionTimestamp
- [ ] Payload includes ALL data since page load or last transmission
- [ ] Buffers cleared after successful transmission
- [ ] No auto-transmission occurs (only on action)

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Implement event-based transmission trigger in TransmissionManager (S)
- [ ] Add action name parameter to triggerTransmission() (XS)
- [ ] Integrate with EventController callback (S)
- [ ] Add actionTimestamp to payload (XS)
- [ ] Set mode to 'single_event' in payload (XS)
- [ ] Ensure complete data collection (all events since last transmission) (S)
- [ ] Implement buffer clearing after successful event transmission (S)
- [ ] Add validation for action name (S)
- [ ] Add console logging for event transmissions (XS)
- [ ] Handle multiple consecutive events (S)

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

- **TC-001**: Critical action triggers transmission
  - Given: Login button configured as critical action
  - When: User clicks login button
  - Then: Transmission triggered immediately

- **TC-002**: Payload mode is 'single_event'
  - Given: Event-triggered transmission
  - When: Payload built
  - Then: Payload.mode = 'single_event'

- **TC-003**: Payload includes action name
  - Given: 'login' action triggered
  - When: Payload built
  - Then: Payload.action = 'login'

- **TC-004**: Payload includes actionTimestamp
  - Given: Action triggered at specific time
  - When: Payload built
  - Then: Payload.actionTimestamp = Unix ms of trigger time

- **TC-005**: Payload includes all data since page load
  - Given: User typed 50 keys and moved mouse 100 times before clicking login
  - When: Login action triggered (first transmission)
  - Then: Payload includes all 50 keystrokes and 100 mouse gestures

- **TC-006**: Payload includes all data since last transmission
  - Given: Previous transmission at t=10s, new events from t=10s to t=25s
  - When: Action triggered at t=25s
  - Then: Payload includes only data from t=10s to t=25s

- **TC-007**: Buffers cleared after successful transmission
  - Given: Event transmission succeeds
  - When: Backend returns 200 OK
  - Then: Keyboard and mouse buffers cleared

- **TC-008**: Multiple actions trigger multiple transmissions
  - Given: Two actions configured (login, signup)
  - When: User clicks login, then clicks signup
  - Then: Two separate transmissions sent (pulse 1, pulse 2)

- **TC-009**: Transmission includes identity context
  - Given: Event triggered
  - When: Payload built
  - Then: Includes deviceId, sessionId, sessionPulse, username

- **TC-010**: Transmission includes page context
  - Given: Event triggered on /login page
  - When: Payload built
  - Then: Includes URL, title, referrer

### Error Cases

- **TC-020**: Transmission fails with network timeout
  - Given: Event triggered, network unreachable
  - When: Transmission attempted
  - Then: Error logged, buffers preserved for retry

- **TC-021**: Transmission fails with HTTP 500
  - Given: Event triggered, backend returns 500
  - When: Transmission attempted
  - Then: Error logged, buffers preserved

- **TC-022**: Action name is empty or null
  - Given: Event triggered with no action name
  - When: Transmission attempted
  - Then: Warning logged, transmission skipped or default name used

- **TC-023**: Action triggered with no collected data
  - Given: User clicks button immediately after page load (no typing/mouse)
  - When: Transmission triggered
  - Then: Payload sent with empty keyboard/mouse arrays

- **TC-024**: Multiple events triggered in rapid succession
  - Given: User double-clicks submit button (< 100ms apart)
  - When: Both clicks trigger event
  - Then: First transmission has data, second has empty buffers (cleared after first)

- **TC-025**: Payload serialization fails
  - Given: Event triggered with corrupt buffer data
  - When: JSON serialization attempted
  - Then: Error caught, partial payload sent or transmission skipped

### Edge Cases

- **TC-030**: Event before any data collected
  - Given: User clicks button immediately on page load (0ms)
  - When: Event triggered
  - Then: Transmission sent with identity/page context only, empty behavioral data

- **TC-031**: Event after long idle period
  - Given: User browsed for 10 minutes, collected 10000 events, then clicked action
  - When: Event triggered
  - Then: Large payload sent with all 10000 events

- **TC-032**: Event during page unload
  - Given: User clicking action while page navigating away
  - When: Event triggered during unload
  - Then: Transmission attempted (may fail), acceptable data loss

- **TC-033**: Same action triggered twice in a row
  - Given: Login action triggered, then triggered again immediately
  - When: Both events fire
  - Then: Two transmissions (pulse 1, pulse 2), second has minimal data

- **TC-034**: Event triggered while continuous auth disabled
  - Given: auto_send = false, only single event mode active
  - When: Event triggered
  - Then: Transmission works correctly (single event mode independent)

- **TC-035**: Very large payload (exceeds size limit)
  - Given: User collected massive amount of data, then clicked action
  - When: Event triggered
  - Then: Payload truncated or split, or error handled gracefully

- **TC-036**: Action triggered on element that no longer exists
  - Given: Listener attached, element removed, event somehow still fires
  - When: Event callback invoked
  - Then: Transmission attempted with current state (no crash)

### Performance Tests

- **TC-040**: Event transmission completes quickly
  - Given: Normal buffered data (~50 events)
  - When: Action triggered
  - Then: Transmission completes < 100ms

- **TC-041**: Large payload transmission
  - Given: 5000 events buffered (5 minutes idle, then action)
  - When: Action triggered
  - Then: Transmission completes < 500ms

- **TC-042**: Multiple rapid events don't block UI
  - Given: User clicks multiple actions rapidly
  - When: Multiple transmissions triggered
  - Then: UI remains responsive, no blocking

- **TC-043**: Memory usage after event transmission
  - Given: Large buffers cleared after transmission
  - When: Check memory usage
  - Then: Memory released promptly, no leaks

### Security Tests

- **TC-050**: Action name sanitized
  - Given: Action name contains special characters or XSS payload
  - When: Payload built
  - Then: Action name properly escaped/sanitized

- **TC-051**: No sensitive data in action payload
  - Given: User typed password before login action
  - When: Payload built
  - Then: Keystroke content not included (timing only)

- **TC-052**: Timestamp cannot be tampered
  - Given: Client attempts to modify actionTimestamp
  - When: Backend receives payload
  - Then: Server validates timestamp is recent and reasonable

- **TC-053**: Session pulse validation
  - Given: Event transmission with pulse N
  - When: Backend validates
  - Then: Pulse sequence must be consistent with previous transmissions

### Integration Tests

- **TC-060**: Login flow with single event mode
  - Given: /login page with auto_send=false, login action configured
  - When: User types username/password, clicks login
  - Then: One transmission when login clicked, includes all typing events

- **TC-061**: Signup flow with single event mode
  - Given: /signup page with signup action configured
  - When: User fills form, clicks signup
  - Then: Transmission includes all form interaction data

- **TC-062**: Transfer flow with single event mode
  - Given: /transfer page with transfer action configured
  - When: User enters amount, clicks transfer
  - Then: Transmission includes all amount entry behavioral data

- **TC-063**: Event transmission after continuous auth stopped
  - Given: Continuous auth running, then stopped, event mode still active
  - When: Action triggered
  - Then: Event transmission works correctly

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

**Event Transmission Flow:**
```typescript
// In EventController
private onActionTriggered(action: CriticalAction): void {
  console.log(`kbio: Critical action triggered: ${action.name}`);
  TransmissionManager.triggerTransmission('event', action.name);
}

// In TransmissionManager
async triggerTransmission(source: 'timer' | 'event', action?: string): Promise<void> {
  const mode = source === 'timer' ? 'continuous' : 'single_event';

  try {
    // Build payload with action metadata
    const payload = this.payloadBuilder.buildPayload(mode, action);

    // Send to backend
    await this.transmitter.send(payload);

    // Clear buffers on success
    this.clearBuffers();

    // Update last transmission time
    this.lastTransmissionTime = Date.now();

    console.log(`kbio: Transmission successful (mode: ${mode}, action: ${action}, pulse: ${payload.identityContext.sessionPulse})`);
  } catch (error) {
    console.error(`kbio: Transmission failed (mode: ${mode}, action: ${action})`, error);
    // Buffers NOT cleared - preserved for retry or next transmission
  }
}
```

**Payload Structure (Single Event):**
```typescript
{
  identityContext: {
    deviceId: string,
    sessionId: string,
    sessionPulse: number,
    username: string | null,
    pulseTimestamp: number
  },
  mode: 'single_event',
  action: 'login_attempt',           // Critical action name
  actionTimestamp: 1234567890123,    // Unix ms
  pageContext: {
    url: string,
    title: string,
    referrer: string
  },
  keyboard: { ... },                 // ALL events since last transmission
  mouse: { ... },                    // ALL gestures since last transmission
  deviceFingerprint: { ... }
}
```

**Action Name Validation:**
```typescript
private validateActionName(action?: string): string {
  if (!action || typeof action !== 'string' || action.trim() === '') {
    console.warn('kbio: Invalid action name, using default');
    return 'unknown_action';
  }
  // Sanitize action name (remove special characters)
  return action.replace(/[^a-zA-Z0-9_-]/g, '_');
}
```

**Timing Considerations:**
- actionTimestamp captured at moment of event trigger
- collectionDuration = actionTimestamp - lastTransmissionTime
- All buffered data from lastTransmissionTime to actionTimestamp included

## Related Stories

- **Blocks**: US-10 (hybrid mode combines timer and event transmissions)
- **Blocked By**: US-3 (needs event listeners)
- **Blocked By**: US-5 (needs payload builder)
- **Related**: US-2 (similar transmission logic, different trigger)
- **Related**: US-9 (retry logic applies to event transmissions too)
