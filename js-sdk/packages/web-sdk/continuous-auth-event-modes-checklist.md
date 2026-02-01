# Continuous Authentication & Event Modes Checklist

## US-1: Continuous Authentication Timer Management
- [x] Add timer controller with start/stop/pause/resume and min interval enforcement
- [x] Wire auto_send/send_interval config (defaults + validation)
- [x] Ensure timer lifecycle is internal-only and fail-safe

## US-2: Automatic Data Transmission on Timer
- [x] Trigger transmission on timer with mode=continuous
- [x] Collect keyboard/mouse/device/network/app telemetry on timer
- [x] Respect privacy consent/tier gating before transmission

## US-3: Critical Action Event Listener Setup
- [x] Attach/detach listeners for critical_actions
- [x] Support multiple event types (click/submit/custom)
- [x] Validate/sanitize action names and selectors

## US-4: Single Event Data Transmission
- [x] Trigger transmission on action with mode=single_event
- [x] Include action name + action_timestamp_ms

## US-5: Transmission Payload Builder
- [x] Include identity + page context + collection window/duration
- [x] Include mode + action metadata when provided

## US-6: Buffer Lifecycle Management
- [x] Clear buffers only on successful transmission
- [x] Preserve data on failed transmission (retry-safe)

## US-7: Collector Buffer Access APIs
- [x] KeyboardCollector.getBufferedEvents + clearBuffer
- [x] MouseCollector.getBufferedGestures + clearBuffer

## US-8: Tab Visibility State Management
- [x] Pause timer on document.hidden; resume on visible
- [x] Clean up listeners on destroy

## US-9: Transmission Retry on Failure
- [x] Preserve retry behavior (429/5xx/backoff)
- [x] Stop transmissions on 401

## US-10: Hybrid Mode Support
- [x] Allow timer + critical actions simultaneously
- [x] Ensure event transmissions do not reset timer

## US-11: Session Pulse Management
- [x] Pulse increments per transmission (already in IdentityManager)

## US-12: Transmission Mode Identification
- [x] Ensure mode field always present in payload

## US-13: Page-Specific Configuration
- [x] Match page configs by exact/prefix/regex
- [x] Reapply config on SPA navigation

## US-14: Multiple Critical Actions
- [x] Support multiple critical_actions with unique names

## US-15: URL Pattern Matching for Actions
- [x] Filter action listeners by url/url_pattern

## US-16: Configuration Update Handling
- [x] updateConfig restarts timer and reattaches listeners
- [x] Respect ignored keys and warn

## US-17: Transmission Coordination
- [x] Serialize simultaneous transmissions (timer + events)

## Docs/Tests
- [x] Update README/type defs as needed
- [x] Run SDK test suite
