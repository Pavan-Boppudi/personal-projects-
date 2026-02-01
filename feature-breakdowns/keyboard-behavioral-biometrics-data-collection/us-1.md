# US-1: Initialize SDK and Capture Session Context

**Feature**: Keyboard Behavioral Biometrics Data Collection
**Size**: M
**Phase**: MVP
**Dependencies**: None

## Description

As a fraud detection system, I need to initialize the SDK and capture comprehensive session context (device fingerprint, network state, viewport, sensors availability, timing baseline) so that backend ML can correlate keyboard behavior with environmental factors and detect device-level anomalies.

## Acceptance Criteria

- [ ] SDK initializes on page load or explicit call
- [ ] Session ID generated (UUID v4)
- [ ] Origin timestamp captured (Date.now())
- [ ] Device fingerprint captured (browser, OS, hardware)
- [ ] Network fingerprint captured (connection type, RTT, downlink)
- [ ] Viewport context captured (dimensions, DPR, color depth)
- [ ] Sensor availability detected (accelerometer, gyroscope, light)
- [ ] Keyboard defaults detected (layout, IME language, spellcheck)
- [ ] Battery state captured (mobile)
- [ ] Session context stored in memory for payload inclusion
- [ ] SDK version included in session context
- [ ] Zero errors during initialization
- [ ] Initialization completes in <50ms

## Technical Tasks

### Core Initialization

- [ ] **Create SDK entry point** (XS) - Export `initialize()` function with optional config
- [ ] **Generate session ID** (XS) - Use UUID v4 or crypto.randomUUID()
- [ ] **Capture origin timestamp** (XS) - Store Date.now() as session baseline
- [ ] **Create SessionContext interface** (S) - TypeScript interface matching spec
- [ ] **Implement session context builder** (M) - Collect all context fields

### Device Fingerprinting

- [ ] **Capture user agent** (XS) - navigator.userAgent
- [ ] **Capture platform** (XS) - navigator.platform
- [ ] **Capture device memory** (XS) - navigator.deviceMemory (GB)
- [ ] **Capture hardware concurrency** (XS) - navigator.hardwareConcurrency
- [ ] **Capture max touch points** (XS) - navigator.maxTouchPoints
- [ ] **Generate device fingerprint ID** (S) - Hash of device properties

### Viewport Context

- [ ] **Capture viewport dimensions** (XS) - window.innerWidth/Height
- [ ] **Capture screen dimensions** (XS) - screen.width/height
- [ ] **Capture device pixel ratio** (XS) - window.devicePixelRatio
- [ ] **Capture color depth** (XS) - screen.colorDepth

### Network Fingerprinting

- [ ] **Detect connection type** (S) - navigator.connection.type
- [ ] **Detect effective type** (S) - navigator.connection.effectiveType
- [ ] **Capture RTT** (XS) - navigator.connection.rtt
- [ ] **Capture downlink** (XS) - navigator.connection.downlink (Mbps)
- [ ] **Detect data saver mode** (XS) - navigator.connection.saveData
- [ ] **Generate network fingerprint ID** (S) - Hash of network properties

### Battery Context (Mobile)

- [ ] **Request battery API** (S) - navigator.getBattery() promise
- [ ] **Capture battery level** (XS) - battery.level (0.0-1.0)
- [ ] **Capture charging state** (XS) - battery.charging boolean

### Keyboard Defaults

- [ ] **Detect keyboard layout** (M) - navigator.keyboard.getLayoutMap() if available
- [ ] **Detect IME language** (XS) - navigator.language
- [ ] **Check spellcheck default** (S) - Create temp input, read spellcheck attribute
- [ ] **Check autocorrect default** (S) - Create temp input, read autocorrect attribute

### Sensor Availability Detection

- [ ] **Detect accelerometer** (S) - Try DeviceMotionEvent, check support
- [ ] **Detect gyroscope** (S) - Try DeviceOrientationEvent, check support
- [ ] **Detect ambient light sensor** (S) - Try AmbientLightSensor API
- [ ] **Detect orientation sensor** (S) - Check screen.orientation support

### Timestamps & Versioning

- [ ] **Capture page load timestamp** (XS) - performance.timing.loadEventEnd
- [ ] **Capture SDK init timestamp** (XS) - performance.now() at init
- [ ] **Include SDK version** (XS) - Hardcoded version string (e.g., "2.0.0")

### Configuration

- [ ] **Define SDK config interface** (S) - TypeScript config options
- [ ] **Accept API endpoint** (XS) - Config option for backend URL
- [ ] **Accept user ID** (XS) - Optional hashed user ID
- [ ] **Accept debug mode** (XS) - Enable console logging

### Error Handling

- [ ] **Wrap fingerprinting in try-catch** (S) - Graceful fallback for missing APIs
- [ ] **Provide defaults for missing data** (S) - null/0 for unavailable fields
- [ ] **Log initialization errors** (S) - Console.error in debug mode

## Test Cases

### Happy Path

- **TC-001**: Initialize SDK on page load, verify session ID generated
- **TC-002**: Initialize SDK explicitly via `initialize()`, verify context captured
- **TC-003**: Verify origin timestamp is Unix milliseconds
- **TC-004**: Verify device fingerprint includes user agent, platform, memory
- **TC-005**: Verify network fingerprint includes connection type, RTT
- **TC-006**: Verify viewport context includes width, height, DPR
- **TC-007**: Verify sensor availability flags set correctly on mobile
- **TC-008**: Verify battery state captured on mobile devices
- **TC-009**: Verify keyboard layout detected (QWERTY/AZERTY/etc.)
- **TC-010**: Verify IME language captured (en-US, zh-CN, etc.)

### Configuration Tests

- **TC-020**: Initialize with custom API endpoint, verify stored
- **TC-021**: Initialize with hashed user ID, verify included in context
- **TC-022**: Initialize with debug mode enabled, verify logging active
- **TC-023**: Initialize without config, verify defaults used
- **TC-024**: Initialize multiple times, verify only first init succeeds

### Error Cases

- **TC-030**: Initialize on browser without deviceMemory, verify null fallback
- **TC-031**: Initialize on browser without connection API, verify null network fields
- **TC-032**: Initialize on desktop without battery API, verify null battery fields
- **TC-033**: Initialize with invalid config, verify error thrown
- **TC-034**: Initialize on browser without keyboard API, verify fallback to navigator.language
- **TC-035**: Battery API promise rejects, verify null battery fields
- **TC-036**: Keyboard layout detection fails, verify null layout field

### Edge Cases

- **TC-040**: Initialize in iframe, verify correct viewport dimensions
- **TC-041**: Initialize in private/incognito mode, verify no errors
- **TC-042**: Initialize with very long user agent (>500 chars), verify truncation
- **TC-043**: Initialize on browser with zero deviceMemory, verify 0 not null
- **TC-044**: Initialize on device with maxTouchPoints = 0, verify captured
- **TC-045**: Initialize on device with unusual DPR (3.5), verify captured
- **TC-046**: Initialize on slow network (2G), verify RTT >1000ms captured
- **TC-047**: Initialize with data saver mode enabled, verify flag true

### Browser Compatibility

- **TC-050**: Initialize on Chrome desktop, verify all context captured
- **TC-051**: Initialize on Firefox desktop, verify all context captured
- **TC-052**: Initialize on Safari desktop, verify graceful API fallbacks
- **TC-053**: Initialize on Edge desktop, verify all context captured
- **TC-054**: Initialize on Chrome mobile (Android), verify mobile sensors detected
- **TC-055**: Initialize on Safari mobile (iOS), verify battery/sensor fallbacks
- **TC-056**: Initialize on Firefox mobile (Android), verify context captured
- **TC-057**: Initialize on Samsung Internet, verify compatibility
- **TC-058**: Initialize on Opera, verify context captured

### Performance Tests

- **TC-060**: Initialize SDK, verify completes in <50ms
- **TC-061**: Initialize SDK 100 times (reload test), verify avg <50ms
- **TC-062**: Initialize on slow device (throttled CPU), verify completes <100ms
- **TC-063**: Verify memory footprint after init <1MB

### Security Tests

- **TC-070**: Verify session ID is cryptographically random (UUID v4 format)
- **TC-071**: Verify no sensitive data in session context (no cookies, localStorage keys)
- **TC-072**: Verify device fingerprint is deterministic (same device = same ID)
- **TC-073**: Verify user ID is never captured directly (only hashed ID if provided)
- **TC-074**: Verify no PII in captured context (no email, name, phone)

### Timestamp Validation

- **TC-080**: Verify origin timestamp is reasonable (within 1 second of Date.now())
- **TC-081**: Verify page load timestamp <= SDK init timestamp
- **TC-082**: Verify session start timestamp is Unix milliseconds (13 digits)
- **TC-083**: Initialize on device with wrong system clock, verify timestamp captured anyway

### Cross-Platform Tests

- **TC-090**: Initialize on Windows desktop, verify platform = "Win32"
- **TC-091**: Initialize on macOS desktop, verify platform = "MacIntel"
- **TC-092**: Initialize on Linux desktop, verify platform = "Linux x86_64"
- **TC-093**: Initialize on Android mobile, verify platform = "Linux armv81"
- **TC-094**: Initialize on iOS mobile, verify platform = "iPhone" or "iPad"

### Sensor Detection Tests

- **TC-100**: Initialize on mobile with accelerometer, verify hasAccelerometer = true
- **TC-101**: Initialize on mobile without gyroscope, verify hasGyroscope = false
- **TC-102**: Initialize on desktop, verify all sensor flags = false
- **TC-103**: Initialize on tablet, verify touch/sensor flags set correctly

### Network Detection Tests

- **TC-110**: Initialize on WiFi, verify connectionType = "wifi"
- **TC-111**: Initialize on 4G, verify effectiveType = "4g"
- **TC-112**: Initialize on slow 3G, verify RTT >300ms
- **TC-113**: Initialize on ethernet, verify connectionType = "ethernet"
- **TC-114**: Initialize offline, verify connection fields null

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

**Device Fingerprinting**:
- Use cryptographic hash (SHA-256) of device properties for deterministic fingerprint ID
- Include: userAgent + platform + deviceMemory + hardwareConcurrency + maxTouchPoints + screen dimensions
- Truncate hash to 16 hex chars for compact ID

**Network Fingerprinting**:
- Hash of: connectionType + effectiveType + RTT + downlink
- Recalculate on connection change events for session-level tracking

**Battery API**:
- Returns Promise, handle with await or .then()
- Not available on desktop browsers (except Chrome)
- Deprecated in Safari for privacy reasons

**Keyboard Layout Detection**:
- `navigator.keyboard.getLayoutMap()` only in Chromium browsers
- Fallback: Use navigator.language as proxy for layout
- QWERTY (en-*), AZERTY (fr-*), QWERTZ (de-*)

**Performance**:
- Batch all fingerprinting in single function call
- Avoid synchronous document operations (createElement for spellcheck detection)
- Use cached values if re-initialized

## Related Stories

- **Blocks**: US-2 (needs session context for event collection)
- **Blocked By**: None
- **Related**: US-11 (performance optimization may refactor init)
