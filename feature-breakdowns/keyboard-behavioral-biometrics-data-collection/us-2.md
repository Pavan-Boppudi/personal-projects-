# US-2: Capture Keyboard Events with Zone Mapping

**Feature**: Keyboard Behavioral Biometrics Data Collection
**Size**: L
**Phase**: MVP
**Dependencies**: US-1

## Description

As a fraud detection system, I need to capture every keyboard event (keydown, keyup) with sub-millisecond timing precision and map each key to anatomical zones (11 zones based on finger positions), creating ultra-compact 9-field tuples with ZERO client-side processing, so backend ML can analyze typing patterns for bot detection and user identification.

## Acceptance Criteria

- [ ] Attach keydown/keyup listeners to document (capture phase)
- [ ] Capture performance.now() timestamp for each event (0.1ms precision)
- [ ] Map each key to zone (1-11) using event.code
- [ ] Determine zone type (ALPHA, NUMBER, SPECIAL, MODIFIER, NAV_EDIT, etc.)
- [ ] Extract key data (context only, NOT actual key value)
- [ ] Capture touch pressure (0.0-1.0) for touch keyboards
- [ ] Detect input source (STD, PAD, VIRTUAL, TOUCH)
- [ ] Build flags bitmask (repeat, composed, untrusted, modified, lock states)
- [ ] Create 9-field tuple: [zoneId, type, keyData, tsOrigin, tsKeydown, tsKeyup, pressure, source, flags]
- [ ] Match keydown with keyup events for same key
- [ ] Store events in memory buffer (no processing)
- [ ] Handle rapid typing (100+ WPM) without dropped events
- [ ] Support all keyboard layouts (QWERTY, AZERTY, QWERTZ, etc.)
- [ ] Zero overhead for non-keystroke events (mouse, scroll, etc.)

## Technical Tasks

### Event Listener Setup

- [ ] **Create KeyboardEventCollector class** (S) - Main event collector
- [ ] **Attach keydown listener** (S) - document.addEventListener('keydown', handler, true)
- [ ] **Attach keyup listener** (S) - document.addEventListener('keyup', handler, true)
- [ ] **Use capture phase** (XS) - Pass `true` for capture to intercept all events
- [ ] **Prevent listener duplication** (S) - Track listener state, only attach once

### Zone Mapping (11 Zones)

- [ ] **Define zone constants** (S) - Enum or const object for zones 1-11
- [ ] **Create ZoneMapper class** (M) - Static zone lookup methods
- [ ] **Map zone 1 keys** (XS) - Left pinky: Q A Z 1 ! `
- [ ] **Map zone 2 keys** (XS) - Left ring: W S X 2 @
- [ ] **Map zone 3 keys** (XS) - Left middle: E D C 3 #
- [ ] **Map zone 4 keys** (XS) - Left index inner: R F V 4 $
- [ ] **Map zone 5 keys** (XS) - Left index outer: T G B 5 %
- [ ] **Map zone 6 keys** (XS) - Right index outer: Y H N 6 ^
- [ ] **Map zone 7 keys** (XS) - Right index inner: U J M 7 &
- [ ] **Map zone 8 keys** (XS) - Right middle: I K , 8 *
- [ ] **Map zone 9 keys** (XS) - Right ring: O L . 9 (
- [ ] **Map zone 10 keys** (S) - Right pinky: P 0 ) - = [ ] \ / ; '
- [ ] **Map zone 11 keys** (S) - Explicit: Space, Backspace, Delete, Enter, Tab, Esc, Arrows, Modifiers
- [ ] **Handle unmapped keys** (S) - Return zone 0 for unknown keys
- [ ] **Support AZERTY layout** (S) - Alternative mapping for French keyboards
- [ ] **Support QWERTZ layout** (S) - Alternative mapping for German keyboards

### Zone Type Detection

- [ ] **Define ZoneType enum** (S) - ALPHA, NUMBER, SPECIAL, MODIFIER, NAV_EDIT, SYMBOL_STD, SYMBOL_MATH
- [ ] **Implement type detection** (M) - Map event.code to zone type
- [ ] **Detect ALPHA type** (XS) - A-Z keys
- [ ] **Detect NUMBER type** (XS) - 0-9 keys
- [ ] **Detect MODIFIER type** (S) - Shift, Ctrl, Alt, Meta (left/right)
- [ ] **Detect NAV_EDIT type** (S) - Space, Backspace, Delete, Enter, Tab, Arrows
- [ ] **Detect SPECIAL type** (S) - Punctuation, brackets, quotes
- [ ] **Detect SYMBOL_STD type** (S) - Common symbols (!, @, #, $, %)
- [ ] **Detect SYMBOL_MATH type** (S) - Math symbols (+, -, *, /, =)

### Key Data Extraction (Context Only)

- [ ] **Extract key data for ALPHA** (S) - "upper" or "lower" (NOT actual letter)
- [ ] **Extract key data for NUMBER** (S) - "digit" or "symbol" (NOT actual number)
- [ ] **Extract key data for MODIFIER** (S) - Exact modifier key (ShiftLeft, CtrlRight, etc.)
- [ ] **Extract key data for NAV_EDIT** (S) - Exact key (backspace, delete, enter, etc.)
- [ ] **Extract key data for SPECIAL** (XS) - Key category (punctuation, bracket, quote)
- [ ] **Never capture actual key value** (XS) - Ensure privacy, only context

### Touch Pressure Capture

- [ ] **Detect touch event** (S) - Check if event has TouchEvent properties
- [ ] **Extract pressure from touch** (S) - TouchEvent.force or TouchEvent.pressure (0.0-1.0)
- [ ] **Default pressure for keyboard** (XS) - 0.5 for standard keyboard events
- [ ] **Default pressure for modifier** (XS) - 0.0 for non-pressure keys (Shift, Ctrl, etc.)
- [ ] **Validate pressure range** (S) - Clamp to 0.0-1.0 if out of bounds

### Input Source Detection

- [ ] **Define InputSource enum** (S) - STD, PAD, VIRTUAL, TOUCH
- [ ] **Detect standard keyboard** (S) - Default source if no indicators
- [ ] **Detect numeric keypad** (S) - event.location === KeyboardEvent.DOM_KEY_LOCATION_NUMPAD
- [ ] **Detect virtual keyboard** (S) - Desktop on-screen keyboard (check for specific codes)
- [ ] **Detect touch keyboard** (S) - Mobile/tablet touch screen keyboard (check TouchEvent)

### Flags Bitmask Construction

- [ ] **Define KeystrokeFlags enum** (S) - Bitmask values (REPEAT, COMPOSED, UNTRUSTED, etc.)
- [ ] **Detect repeat events** (XS) - event.repeat flag
- [ ] **Detect IME composition** (S) - event.isComposing flag
- [ ] **Detect untrusted events** (XS) - !event.isTrusted (script-generated)
- [ ] **Detect modifier held** (S) - event.shiftKey || event.ctrlKey || event.altKey || event.metaKey
- [ ] **Detect Caps Lock** (S) - event.getModifierState('CapsLock')
- [ ] **Detect Num Lock** (S) - event.getModifierState('NumLock')
- [ ] **Detect Scroll Lock** (S) - event.getModifierState('ScrollLock')
- [ ] **Build bitmask** (S) - Bitwise OR all active flags

### Event Tuple Creation

- [ ] **Create tuple structure** (M) - 9-element array: [zoneId, type, keyData, tsOrigin, tsKeydown, tsKeyup, pressure, source, flags]
- [ ] **Capture keydown timestamp** (S) - performance.now() at keydown event
- [ ] **Set keyup timestamp to 0** (XS) - Pending until keyup event received
- [ ] **Store origin timestamp** (XS) - Session origin timestamp from SessionContext
- [ ] **Validate tuple structure** (S) - Type guards to ensure correct types

### Keydown/Keyup Matching

- [ ] **Create pending event map** (S) - Map<event.code, KeystrokeEvent> for unmatched keydowns
- [ ] **Store keydown in map** (S) - On keydown, add tuple to pending map
- [ ] **Match keyup event** (M) - On keyup, find matching keydown by event.code
- [ ] **Update keyup timestamp** (S) - Set tuple[5] = performance.now()
- [ ] **Remove from pending map** (S) - After matching, delete from map
- [ ] **Handle orphaned keydowns** (S) - Keydown without keyup (held key when page unloads)
- [ ] **Handle orphaned keyups** (S) - Keyup without keydown (key pressed before SDK init)

### Event Buffering

- [ ] **Create in-memory buffer** (S) - Array<KeystrokeEvent> for event storage
- [ ] **Append events to buffer** (XS) - On keydown, push tuple to buffer
- [ ] **Preserve event order** (XS) - Maintain chronological order in buffer

### Performance Optimization

- [ ] **Use event delegation** (XS) - Single listener on document, not per-element
- [ ] **Minimize allocations** (S) - Reuse objects where possible
- [ ] **Avoid DOM queries** (XS) - Don't query DOM in event handler
- [ ] **Use WeakMap for pending events** (S) - Allow garbage collection of old events
- [ ] **Profile event handler** (M) - Ensure <2ms overhead per event

## Test Cases

### Happy Path - Basic Typing

- **TC-001**: Type single lowercase letter (e.g., 'a'), verify tuple created with zone 1, type ALPHA, keyData "lower"
- **TC-002**: Type single uppercase letter (e.g., 'A'), verify tuple with keyData "upper", MODIFIED flag set
- **TC-003**: Type single digit (e.g., '5'), verify tuple with zone 5, type NUMBER, keyData "digit"
- **TC-004**: Type single special char (e.g., '!'), verify tuple with zone 1, type SYMBOL_STD, keyData "symbol"
- **TC-005**: Press Space, verify tuple with zone 11, type NAV_EDIT, keyData "space"
- **TC-006**: Press Backspace, verify tuple with zone 11, type NAV_EDIT, keyData "backspace"
- **TC-007**: Press Enter, verify tuple with zone 11, type NAV_EDIT, keyData "enter"
- **TC-008**: Press Tab, verify tuple with zone 11, type NAV_EDIT, keyData "tab"
- **TC-009**: Type word "hello", verify 5 tuples created in correct order
- **TC-010**: Type sentence with spaces, verify Space events captured

### Zone Mapping Validation

- **TC-020**: Type all zone 1 keys (Q, A, Z, 1), verify zone = 1
- **TC-021**: Type all zone 2 keys (W, S, X, 2), verify zone = 2
- **TC-022**: Type all zone 3 keys (E, D, C, 3), verify zone = 3
- **TC-023**: Type all zone 4 keys (R, F, V, 4), verify zone = 4
- **TC-024**: Type all zone 5 keys (T, G, B, 5), verify zone = 5
- **TC-025**: Type all zone 6 keys (Y, H, N, 6), verify zone = 6
- **TC-026**: Type all zone 7 keys (U, J, M, 7), verify zone = 7
- **TC-027**: Type all zone 8 keys (I, K, comma, 8), verify zone = 8
- **TC-028**: Type all zone 9 keys (O, L, period, 9), verify zone = 9
- **TC-029**: Type zone 10 keys (P, 0, semicolon, etc.), verify zone = 10
- **TC-030**: Press all zone 11 keys (modifiers, arrows, etc.), verify zone = 11

### Timing Precision

- **TC-040**: Type two keys rapidly (<100ms apart), verify both timestamps captured
- **TC-041**: Hold key for 500ms, verify keydown and keyup timestamps differ by ~500ms
- **TC-042**: Type at 120 WPM (fast typing), verify all events captured
- **TC-043**: Type very slowly (5s between keys), verify all events captured
- **TC-044**: Verify performance.now() precision (sub-millisecond)
- **TC-045**: Type 1000 keys, verify timestamps monotonically increasing

### Keydown/Keyup Matching

- **TC-050**: Press and release 'a', verify keyup timestamp updated in tuple
- **TC-051**: Press 'a' and 'b' before releasing, verify both in pending map
- **TC-052**: Press 'a', release 'a', verify removed from pending map
- **TC-053**: Hold 'a' (auto-repeat), verify multiple keydown events
- **TC-054**: Press 'a', never release, verify keyup timestamp remains 0
- **TC-055**: Release 'a' before SDK init, verify orphaned keyup ignored
- **TC-056**: Press 'Shift', type 'A', release 'Shift', verify both events matched

### Modifier Keys

- **TC-060**: Press ShiftLeft, verify zone 11, type MODIFIER, keyData "ShiftLeft"
- **TC-061**: Press ShiftRight, verify keyData "ShiftRight" (handedness detection)
- **TC-062**: Press CtrlLeft, verify zone 11, type MODIFIER, keyData "CtrlLeft"
- **TC-063**: Press AltLeft, verify zone 11, type MODIFIER, keyData "AltLeft"
- **TC-064**: Press MetaLeft (Cmd/Win), verify zone 11, type MODIFIER, keyData "MetaLeft"
- **TC-065**: Type 'A' with Shift held, verify MODIFIED flag set on 'A' event
- **TC-066**: Type 'C' with Ctrl held, verify MODIFIED flag set

### Flags Bitmask

- **TC-070**: Hold 'a' (auto-repeat), verify REPEAT flag set (bit 0)
- **TC-071**: Type in IME composition mode, verify COMPOSED flag set (bit 1)
- **TC-072**: Simulate script-generated event, verify UNTRUSTED flag set (bit 2)
- **TC-073**: Type with modifier held, verify MODIFIED flag set (bit 3)
- **TC-074**: Type with Caps Lock on, verify CAPS_LOCK flag set (bit 4)
- **TC-075**: Type on numpad with Num Lock on, verify NUM_LOCK flag set (bit 5)
- **TC-076**: Type with Scroll Lock on, verify SCROLL_LOCK flag set (bit 6)
- **TC-077**: Multiple flags active, verify bitwise OR (e.g., REPEAT | MODIFIED = 9)

### Touch Pressure

- **TC-080**: Type on touch keyboard (mobile), verify pressure in range 0.0-1.0
- **TC-081**: Type hard on touch keyboard, verify pressure >0.7
- **TC-082**: Type soft on touch keyboard, verify pressure <0.3
- **TC-083**: Type on physical keyboard, verify pressure = 0.5 (default)
- **TC-084**: Press modifier on touch keyboard, verify pressure = 0.0
- **TC-085**: Pressure value out of range (e.g., 1.5), verify clamped to 1.0

### Input Source Detection

- **TC-090**: Type on standard keyboard, verify source = "STD"
- **TC-091**: Type on numeric keypad, verify source = "PAD"
- **TC-092**: Type on desktop virtual keyboard, verify source = "VIRTUAL"
- **TC-093**: Type on mobile touch keyboard, verify source = "TOUCH"
- **TC-094**: Switch between keyboard and numpad, verify source changes

### Edge Cases

- **TC-100**: Type unknown key (e.g., F13), verify zone = 0
- **TC-101**: Type on non-QWERTY layout (AZERTY), verify zone mapping correct
- **TC-102**: Type emoji picker shortcut (Win + .), verify events captured
- **TC-103**: Type with IME active (Japanese), verify COMPOSED flag set
- **TC-104**: Type very long word (>100 chars), verify all events buffered
- **TC-105**: Type while page is loading, verify events captured after init
- **TC-106**: Type in contentEditable element, verify events captured
- **TC-107**: Type in textarea, verify events captured
- **TC-108**: Type in password field, verify events captured (no content)
- **TC-109**: Type in disabled field, verify no events captured (or events with disabled flag)
- **TC-110**: Type during page unload, verify buffered events not lost

### Error Cases

- **TC-120**: Event handler throws error, verify subsequent events still captured
- **TC-121**: Invalid event object, verify graceful handling
- **TC-122**: Missing event.code, verify fallback to event.key or ignore
- **TC-123**: Missing event.timeStamp, verify fallback to performance.now()
- **TC-124**: performance.now() not available, verify fallback to Date.now()
- **TC-125**: Event with null target, verify no crash

### Performance Tests

- **TC-130**: Type single key, verify event handler completes in <2ms
- **TC-131**: Type 100 keys rapidly, verify avg overhead <2ms per key
- **TC-132**: Type 1000 keys, verify memory usage <5MB
- **TC-133**: Type at 200 WPM (extreme speed), verify no dropped events
- **TC-134**: Run event handler 10,000 times, verify no memory leaks
- **TC-135**: Measure CPU usage during typing, verify <5% CPU

### Security Tests

- **TC-140**: Verify actual key values never stored (privacy)
- **TC-141**: Verify typed content cannot be reconstructed from tuples
- **TC-142**: Script injection attempt, verify UNTRUSTED flag set
- **TC-143**: Verify no keystroke content in console logs (debug mode)
- **TC-144**: Type password, verify only zone/type/timing captured, not content

### Browser Compatibility

- **TC-150**: Type on Chrome desktop, verify all events captured
- **TC-151**: Type on Firefox desktop, verify all events captured
- **TC-152**: Type on Safari desktop, verify all events captured
- **TC-153**: Type on Edge desktop, verify all events captured
- **TC-154**: Type on Chrome mobile (Android), verify touch pressure captured
- **TC-155**: Type on Safari mobile (iOS), verify events captured (pressure may be unavailable)
- **TC-156**: Type on Firefox mobile, verify events captured
- **TC-157**: Type on Samsung Internet, verify compatibility

### Cross-Platform Tests

- **TC-160**: Type on Windows keyboard, verify zone mapping correct
- **TC-161**: Type on Mac keyboard, verify zone mapping correct
- **TC-162**: Type on Linux keyboard, verify zone mapping correct
- **TC-163**: Type on Android virtual keyboard, verify source = TOUCH
- **TC-164**: Type on iOS virtual keyboard, verify source = TOUCH

### Keyboard Layout Tests

- **TC-170**: Type on QWERTY layout, verify zone mapping
- **TC-171**: Type on AZERTY layout (French), verify adjusted zone mapping
- **TC-172**: Type on QWERTZ layout (German), verify adjusted zone mapping
- **TC-173**: Type on Dvorak layout, verify best-effort zone mapping
- **TC-174**: Switch keyboard layout mid-session, verify events captured

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

**Event Listener Capture Phase**:
- Use `capture: true` to intercept events before they reach target elements
- Prevents event cancellation by other scripts from blocking data collection
- Ensures SDK sees all keyboard events regardless of element focus

**Zone Mapping Strategy**:
- Use `event.code` (physical key position) instead of `event.key` (character)
- event.code is layout-independent (KeyA is always same physical position)
- Supports QWERTY, AZERTY, QWERTZ without remapping
- Zone 11 uses explicit key codes (Space, Backspace, etc.)

**Performance Optimization**:
- Keydown handler must complete in <2ms to avoid input lag
- Use lookup tables (const objects) instead of if-else chains
- Minimize object allocations (reuse tuple structure if possible)
- Avoid synchronous DOM operations in event handler
- Profile with Chrome DevTools Performance tab

**Touch Pressure**:
- Available on touch-screen devices with pressure-sensitive displays
- TouchEvent.force (iOS) or TouchEvent.pressure (Android)
- Not available on physical keyboards (use 0.5 default)
- Not available on some budget touch devices (use 0.5 default)

**Keydown/Keyup Matching**:
- Use WeakMap or Map<event.code, tuple> for pending events
- Clear map on page unload to prevent memory leaks
- Handle edge case: key pressed before SDK init, released after
- Handle edge case: key pressed, page unloads before release

**Privacy**:
- CRITICAL: Never store event.key, event.char, or actual typed characters
- Only store zone ID, type category, and context (upper/lower, digit/symbol)
- Backend cannot reconstruct typed content from tuples
- Verify in tests that content reconstruction is impossible

## Related Stories

- **Blocks**: US-3, US-4, US-5, US-6, US-9, US-10 (all depend on event collection)
- **Blocked By**: US-1 (needs session context)
- **Related**: US-11 (performance optimization will focus on this module)
