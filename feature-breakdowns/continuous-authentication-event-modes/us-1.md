# US-1: Continuous Authentication Timer Management

**Feature**: Continuous Authentication & Event Modes
**Size**: S
**Phase**: MVP
**Dependencies**: None

## Description

Create timer infrastructure to trigger periodic transmissions for continuous authentication mode. The timer must support start, stop, pause, and resume operations with configurable interval.

## Acceptance Criteria

- [ ] Timer starts when `auto_send: true` is configured
- [ ] Timer fires at configured `send_interval` (default 10000ms)
- [ ] Timer can be stopped and restarted
- [ ] Timer state is managed internally (not exposed globally)
- [ ] Minimum interval is 1000ms (1 second)
- [ ] Timer fires callback on each interval

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Create `ContinuousAuthController.ts` class (S)
- [ ] Implement `start()` method to initialize timer with setInterval (XS)
- [ ] Implement `stop()` method to clear timer with clearInterval (XS)
- [ ] Implement `pause()` method to set isPaused flag (XS)
- [ ] Implement `resume()` method to clear isPaused flag (XS)
- [ ] Add constructor to accept config (autoSend, sendInterval) (XS)
- [ ] Add interval validation (reject < 1000ms, fallback to default) (S)
- [ ] Add timer callback registration (onTimerFire) (XS)
- [ ] Add timer state tracking (timerId, isPaused) (XS)
- [ ] Add console logging for timer lifecycle events (XS)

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

- **TC-001**: Timer starts with default interval (10000ms)
  - Given: auto_send = true, no send_interval specified
  - When: ContinuousAuthController initialized and started
  - Then: Timer created with 10000ms interval

- **TC-002**: Timer starts with custom interval (5000ms)
  - Given: auto_send = true, send_interval = 5000
  - When: ContinuousAuthController initialized and started
  - Then: Timer created with 5000ms interval

- **TC-003**: Timer fires callback at specified interval
  - Given: Timer started with 3000ms interval
  - When: 3000ms elapses
  - Then: Registered callback function invoked

- **TC-004**: Timer fires callback multiple times
  - Given: Timer running with 2000ms interval
  - When: 6000ms elapses
  - Then: Callback invoked 3 times

- **TC-005**: Timer can be stopped
  - Given: Timer running
  - When: stop() called
  - Then: Timer cleared, no further callbacks

- **TC-006**: Timer can be restarted after stop
  - Given: Timer stopped
  - When: start() called again
  - Then: New timer created, callbacks resume

### Error Cases

- **TC-010**: Invalid interval (< 1000ms) rejected
  - Given: send_interval = 500
  - When: Timer initialized
  - Then: Error logged, fallback to default 10000ms

- **TC-011**: Invalid interval (negative) rejected
  - Given: send_interval = -1000
  - When: Timer initialized
  - Then: Error logged, fallback to default 10000ms

- **TC-012**: Invalid interval (non-numeric) rejected
  - Given: send_interval = "invalid"
  - When: Timer initialized
  - Then: Error logged, fallback to default 10000ms

- **TC-013**: Invalid interval (zero) rejected
  - Given: send_interval = 0
  - When: Timer initialized
  - Then: Error logged, fallback to default 10000ms

- **TC-014**: start() called twice doesn't create duplicate timers
  - Given: Timer already running
  - When: start() called again
  - Then: No new timer created, existing timer continues

- **TC-015**: stop() called when not running doesn't error
  - Given: Timer not running
  - When: stop() called
  - Then: No error, no-op

### Edge Cases

- **TC-020**: Pause immediately after start
  - Given: Timer just started (0ms elapsed)
  - When: pause() called immediately
  - Then: Timer paused, callback not fired even when interval elapses

- **TC-021**: Resume immediately after pause
  - Given: Timer paused
  - When: resume() called immediately
  - Then: Timer resumes, callback fires on next interval

- **TC-022**: Multiple pause/resume cycles
  - Given: Timer running
  - When: pause(), resume(), pause(), resume() called in sequence
  - Then: Timer correctly tracks state, fires callbacks when not paused

- **TC-023**: Pause does not reset timer countdown
  - Given: Timer with 5000ms interval, 3000ms elapsed
  - When: pause() called
  - Then: When resumed, callback fires in 2000ms (not 5000ms)

- **TC-024**: Very long interval (1 hour)
  - Given: send_interval = 3600000 (1 hour)
  - When: Timer started
  - Then: Timer created successfully, callback fires after 1 hour

- **TC-025**: Interval exactly at minimum (1000ms)
  - Given: send_interval = 1000
  - When: Timer started
  - Then: Timer created with 1000ms interval, no error

### Performance Tests

- **TC-030**: Timer precision for 1s interval
  - Given: Timer with 1000ms interval
  - When: Measure actual callback timing over 10 fires
  - Then: Average variance < ±50ms

- **TC-031**: Timer precision for 10s interval
  - Given: Timer with 10000ms interval
  - When: Measure actual callback timing over 5 fires
  - Then: Average variance < ±100ms

- **TC-032**: Memory usage with long-running timer
  - Given: Timer running for 1 hour
  - When: Monitor memory usage
  - Then: No memory leaks, stable memory footprint

- **TC-033**: CPU usage during timer execution
  - Given: Timer running with 5000ms interval
  - When: Monitor CPU usage
  - Then: Negligible CPU usage between callbacks

### Security Tests

- **TC-040**: Timer state not exposed on window object
  - Given: Timer running
  - When: Inspect window object
  - Then: Timer ID and internal state not accessible globally

- **TC-041**: Callback cannot be tampered from outside
  - Given: Timer running with registered callback
  - When: Attempt to modify callback externally
  - Then: Callback remains unchanged, fires original function

### Browser Compatibility Tests

- **TC-050**: Timer works in Chrome
  - Given: Chrome browser environment
  - When: Timer started
  - Then: setInterval works, callbacks fire correctly

- **TC-051**: Timer works in Firefox
  - Given: Firefox browser environment
  - When: Timer started
  - Then: setInterval works, callbacks fire correctly

- **TC-052**: Timer works in Safari
  - Given: Safari browser environment
  - When: Timer started
  - Then: setInterval works, callbacks fire correctly

- **TC-053**: Timer works in Edge
  - Given: Edge browser environment
  - When: Timer started
  - Then: setInterval works, callbacks fire correctly

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

**Timer Implementation:**
- Use `window.setInterval()` for timer creation
- Store timer ID as private field for cleanup
- Use `window.clearInterval()` for cleanup
- Implement pause via boolean flag check in callback

**State Management:**
- timerId: number | null (null when stopped)
- isPaused: boolean (true when paused)
- sendInterval: number (validated interval in ms)
- autoSend: boolean (whether timer should run)

**Validation:**
```typescript
private validateInterval(interval: number): number {
  if (typeof interval !== 'number' || interval < 1000) {
    console.warn(`kbio: Invalid send_interval (${interval}). Using default 10000ms.`);
    return 10000;
  }
  return interval;
}
```

**Callback Pattern:**
```typescript
private onTimerFire(): void {
  if (!this.isPaused) {
    // Trigger transmission
    this.transmissionCallback();
  }
}
```

## Related Stories

- **Blocks**: US-2 (needs timer to trigger transmissions)
- **Blocks**: US-8 (tab visibility builds on timer pause/resume)
- **Blocks**: US-13 (page configs need timer start/stop)
- **Blocked By**: None
- **Related**: US-16 (config updates may restart timer)
