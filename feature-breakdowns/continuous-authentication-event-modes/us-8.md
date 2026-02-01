# US-8: Tab Visibility State Management

**Feature**: Continuous Authentication & Event Modes
**Size**: S
**Phase**: V1
**Dependencies**: US-1 (Timer)

## Description

Pause continuous authentication timer when tab is hidden and resume when tab becomes visible. Prevents unnecessary transmissions while user is not viewing the page, while continuing to collect data.

## Acceptance Criteria

- [ ] Timer pauses when `document.hidden = true`
- [ ] Timer resumes when `document.hidden = false`
- [ ] Data collection continues while tab hidden
- [ ] First transmission after resume includes all data collected while hidden
- [ ] visibilitychange event listener attached
- [ ] Listener cleaned up when SDK destroyed

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Add visibilitychange event listener in ContinuousAuthController (S)
- [ ] Implement pause() logic when tab hidden (S)
- [ ] Implement resume() logic when tab visible (S)
- [ ] Add isPaused flag tracking (XS)
- [ ] Skip timer callback when paused (S)
- [ ] Add console logging for pause/resume (XS)
- [ ] Add listener cleanup in destructor (S)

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

- **TC-001**: Timer pauses when tab hidden
  - Given: Timer running
  - When: User switches to different tab (document.hidden = true)
  - Then: Timer paused, isPaused = true

- **TC-002**: Timer resumes when tab visible
  - Given: Timer paused
  - When: User switches back to tab (document.hidden = false)
  - Then: Timer resumed, isPaused = false

- **TC-003**: No transmissions while tab hidden
  - Given: Timer paused, tab hidden for 30s
  - When: Timer intervals elapse
  - Then: No transmissions sent

- **TC-004**: Data collection continues while hidden
  - Given: Tab hidden
  - When: Background scripts add events to buffers
  - Then: Events buffered normally

- **TC-005**: First transmission after resume includes hidden data
  - Given: Tab hidden for 30s with events collected
  - When: Tab visible again, timer fires
  - Then: Transmission includes all 30s of data

### Edge Cases

- **TC-010**: Rapid tab switches
  - Given: User rapidly switches tabs (hidden/visible/hidden)
  - When: Multiple visibility changes in < 1s
  - Then: Timer state tracks correctly (no race conditions)

- **TC-011**: Tab hidden for extended period (hours)
  - Given: Tab hidden for 2 hours
  - When: Tab becomes visible again
  - Then: Timer resumes, first transmission has large payload

- **TC-012**: Tab never becomes visible again
  - Given: Tab hidden and user never returns
  - When: Tab stays hidden
  - Then: No transmissions, no errors, buffers keep growing

- **TC-013**: Initial page load with tab already hidden
  - Given: Page loaded in background tab
  - When: SDK initializes
  - Then: Timer starts paused if tab hidden

### Performance Tests

- **TC-020**: Visibility event handler is fast
  - Given: Visibility change event fires
  - When: Handler executes
  - Then: Completes in < 5ms

- **TC-021**: No memory leaks from visibility listeners
  - Given: SDK running for extended period
  - When: Many visibility changes
  - Then: No memory leaks from listeners

### Additional Coverage (Audit)

- **TC-EX-001**: US-8: Tab Visibility State Management works in default configuration without errors.
- **TC-EX-002**: US-8: Tab Visibility State Management works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-8: Tab Visibility State Management produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-8: Tab Visibility State Management throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-8: Tab Visibility State Management stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-8: Tab Visibility State Management (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

**Visibility Handling:**
```typescript
class ContinuousAuthController {
  constructor(config: Config) {
    // ...
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.pause();
      } else {
        this.resume();
      }
    });
  }

  pause(): void {
    this.isPaused = true;
    console.log('kbio: Continuous auth paused (tab hidden)');
  }

  resume(): void {
    this.isPaused = false;
    console.log('kbio: Continuous auth resumed (tab visible)');
  }

  private onTimerFire(): void {
    if (!this.isPaused) {
      // Trigger transmission
      this.transmissionCallback();
    }
  }
}
```

## Related Stories

- **Blocked By**: US-1 (extends timer with pause/resume)
- **Related**: US-2 (paused timer doesn't trigger transmissions)
