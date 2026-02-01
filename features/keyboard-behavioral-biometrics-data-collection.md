# Keyboard Behavioral Biometrics Data Collection - JavaScript SDK

**Status:** Draft
**Priority:** Critical
**Owner:** kbio Engineering Team
**Created:** 2026-01-30
**Last Updated:** 2026-01-31

---

## Overview

### Summary

**Privacy-first keyboard biometrics capture**: High-fidelity keyboard-only data collection focused on timing and biomechanics (not content). Captures keystroke timing, zone mapping, pressure (touch keyboards), modifier state, and coarse field context using ultra-compact 9-field tuples, with zero client-side ML. The SDK never transmits actual typed characters, key codes, DOM text, or input values; it derives a zone and a coarse key class locally and transmits only metadata needed for behavioral analysis on the backend.

### Problem Statement

Fraudsters and automated systems bypass traditional authentication using sophisticated techniques:

- **Credential Stuffing Bots**: Automated tools with inhuman typing timing patterns
- **Account Takeover (ATO)**: Different typing patterns reveal unauthorized access
- **Synthetic Identity Fraud**: Machine-generated typing patterns
- **Session Hijacking**: Sudden behavioral changes in typing rhythm
- **Multi-Accounting**: Same physical typist across multiple accounts
- **Advanced Bots**: Variance-injecting bots that mimic human typing inconsistency

Organizations need **maximum-fidelity raw keyboard data collection** to enable backend ML systems to detect sophisticated fraud.

### Goals

**Primary Goals:**

1. **Collect Raw Keystroke Events in Ultra-Compact Format** (ZERO processing):
   - **9-field tuples**: `[zoneId, type, keyClass, tsOrigin, tsKeydown, tsKeyup, pressure, source, flags]`
   - **Sub-millisecond timing**: `performance.now()` with 0.1ms precision
   - **Raw pressure values**: Touch keyboard pressure (0.0-1.0)
   - **Raw modifier state**: Exact Shift/Ctrl/Alt/lock state
   - **NO calculations**: Backend does ALL math (dwell, flight, digraph, entropy, FFT)
   - **100% passive logging**: Just capture keyboard events and transmit

2. **Zone-Based Anatomical Mapping (11 Zones)** (ONLY mapping, NO analysis):
   - **Zones 1-10**: Finger positions (left pinky → right pinky)
   - **Zone 11**: Structural keys (Space, Backspace, Enter, Modifiers, Nav)
   - **Backend analyzes**: Zone transitions, frequency, typing style

3. **Enhanced Keyboard Context** (Everything affecting typing):
   - **Field context**: Field type, geometry, validation state, input method state
   - **Device sensors** (mobile): Orientation, motion, ambient light during typing
   - **Keyboard state**: Layout, repeat rate, IME active, lock states
   - **Environmental**: Network latency, battery, viewport (affects typing performance)

4. **Touch Keyboard Pressure** (Mobile/tablet biometric signal):
   - **Raw pressure**: 0.0-1.0 per keystroke (touch screen keyboards)
   - **Default fallback**: 0.5 if pressure not supported
   - **Backend analyzes**: Pressure variance, per-zone pressure patterns

5. **Advanced Field Context** (Anonymous form interaction):
   - **Field geometry**: Position, size, visibility
   - **Cursor state**: Position on focus/blur (index, NOT content)
   - **Input method**: Spellcheck, autocorrect, autocomplete, IME state
   - **Validation**: Error count, field validity
   - **Timing**: Focus to first key, last key to blur

6. **Mobile Sensor Context** (Typing environment on mobile):
   - **Orientation**: Device tilt (alpha, beta, gamma angles)
   - **Motion**: Acceleration, rotation (typing while moving)
   - **Ambient light**: Screen visibility (affects typing speed)
   - **Screen orientation**: Portrait/landscape mode
   - **Backend correlates**: Sensor data with typing timing patterns

7. **Multiple Timing Sources** (Cross-validation):
   - **performance.now()**: High-resolution timer (0.1ms precision)
   - **event.timeStamp**: Browser event timestamp
   - **Date.now()**: Unix milliseconds
   - **Backend detects**: Clock drift, timing manipulation

8. **Raw Data Collection Only - ZERO Client-Side Processing**:
   - NO typing speed calculation
   - NO dwell/flight time calculation
   - NO digraph/trigraph timing
   - NO rhythm entropy
   - NO zone transition matrix
   - NO FFT analysis
   - NO bot detection
   - NO aggregation
   - **Philosophy**: Client = keyboard event sensor, Backend = AI analyzer

**Secondary Goals:**

- Operate with <2ms overhead per keystroke
- Support offline buffering (IndexedDB) with automatic retry
- Capture paste/autofill detection (NOT content)
- Detect IME usage (Input Method Editor)
- Flag accessibility tools (voice input, screen reader)
- Maintain complete privacy (zero keystroke content)

### Non-Goals

- **Keystroke content logging**: NO actual typed characters
- **Mouse/pointer tracking**: Separate mouse module handles this
- **Client-side analysis**: NO calculations, NO ML, NO detection
- **Real-time feedback**: Purely passive data collection
- **Content reconstruction**: Impossible to recreate typed text

---

## User Stories

### Primary User Story

**As a** security engineer,
**I want** privacy-safe keyboard behavioral biometrics (timing + biomechanics, not content),
**So that** I can detect bots and account takeovers without collecting sensitive user input.

### Additional User Stories

1. **As a** frontend developer,
   **I want** the keyboard module to automatically suppress collection on sensitive inputs and redacted regions,
   **So that** I can meet privacy requirements without writing custom filters.

2. **As a** compliance/privacy officer,
   **I want** consent gating and data minimization tiers to apply to keyboard capture,
   **So that** collection matches legal requirements and customer policy (GDPR/CCPA/ePrivacy).

---

## Functional Requirements

### Core Functionality

#### 1. Event Capture (Timing Only)

- Capture `keydown` / `keyup` timing with `performance.now()` (high-resolution).
- Never transmit:
  - typed characters
  - `event.key`
  - `event.code`
  - DOM input values
- Transmit only:
  - zone id (computed locally from `event.code` and active layout mapping)
  - coarse key class (see data model) and structural key class for navigation/edit keys
  - timestamps, pressure (when available), and flags

#### 2. Default Suppression Rules (Privacy First)

Keyboard capture must be suppressed when:

- Consent is not granted (when consent gating is enabled)
- Target element is:
  - `input[type="password"]` (always)
  - any element marked `data-kbio-redact="true"` or `.kbio-redact`
  - routes configured as redacted (e.g., `/payment`, `/settings/security`)

Note: Suppression means "do not add events to buffers" (not "collect then strip later").

#### 3. Accessibility and Assistive Tech Compatibility

- Do not break screen reader or keyboard-only navigation.
- Treat atypical patterns (slow input, key repeats, IME composition) as valid; collectors must record flags but must not attempt to "classify" users on the client.
- Record coarse IME/composition presence as flags (no text content).

#### 4. Data Minimization Tiers

- `privacy.collection_tier=minimal`: capture timing + zone only; omit extended field/sensor context.
- `privacy.collection_tier=standard`: include non-sensitive field context and keyboard state flags.
- `privacy.collection_tier=extended` (opt-in): include mobile sensor snapshots where available (still no permissions prompts).
 
In configuration/payload language, this corresponds to `privacy.collection_tier = minimal|standard|extended`.

#### 5. Performance Budget

- Target overhead: <2ms per keystroke (ETHOS).
- Avoid synchronous work on the hot path:
  - no DOM queries per event
  - no JSON serialization per event
  - buffer into typed arrays / compact tuples and serialize on flush

---

## Acceptance Criteria

1. No typed content is ever transmitted (verify via tests and code review checklist).
2. Sensitive inputs and redacted regions produce zero keyboard telemetry.
3. In modern browsers, capture rate is >= 99% for normal typing in non-redacted inputs.
4. Under load, keyboard capture does not create long tasks (>50ms) attributable to the SDK.
5. Consent gating blocks capture when required and consent is unknown/denied.

---

## Data Model

### Keystroke Event Tuple (9 Fields)

```typescript
// [zoneId, type, keyClass, tsOrigin, tsKeydown, tsKeyup, pressure, source, flags]
type KeystrokeEvent = [
  number,           // 0: Zone ID (1-11)
  ZoneType,         // 1: Type enum
  KeyClass,         // 2: Coarse key class (NOT the typed character, NOT event.code)
  number,           // 3: Origin Timestamp (session start, Unix ms)
  number,           // 4: Keydown Timestamp (performance.now() ms)
  number,           // 5: Keyup Timestamp (performance.now() ms, 0 if pending)
  number,           // 6: Pressure (0.0-1.0, touch keyboards only)
  InputSource,      // 7: Source class
  number            // 8: Flags (bitmask)
];

type KeyClass =
  | "ALPHA"         // Any letter key (coarse; cannot recover character)
  | "NUMBER"        // Any number key (coarse)
  | "SYMBOL"        // Any symbol key (coarse)
  | "SPACE"
  | "ENTER"
  | "BACKSPACE"
  | "DELETE"
  | "TAB"
  | "ESCAPE"
  | "ARROW"
  | "MODIFIER"
  | "FUNCTION"
  | "UNKNOWN";

type ZoneType =
  | "ALPHA"         // Alphabetic zone
  | "NUMBER"        // Numeric zone
  | "SPECIAL"       // Special chars zone
  | "MODIFIER"      // Shift, Ctrl, Alt, Meta
  | "NAV_EDIT"      // Space, Backspace, Delete, Enter, Tab, Arrows
  | "SYMBOL_STD"    // Standard symbols
  | "SYMBOL_MATH";  // Math symbols

type InputSource =
  | "STD"           // Standard keyboard
  | "PAD"           // Numeric keypad
  | "VIRTUAL"       // On-screen keyboard (desktop)
  | "TOUCH";        // Touch screen keyboard (mobile)

// Flags bitmask (bitwise OR)
enum KeystrokeFlags {
  NONE = 0,
  REPEAT = 1 << 0,        // Auto-repeat event (bit 0)
  COMPOSED = 1 << 1,      // IME composition active (bit 1)
  UNTRUSTED = 1 << 2,     // Script-generated event (bit 2)
  MODIFIED = 1 << 3,      // Modifier key held (bit 3)
  CAPS_LOCK = 1 << 4,     // Caps Lock on (bit 4)
  NUM_LOCK = 1 << 5,      // Num Lock on (bit 5)
  SCROLL_LOCK = 1 << 6    // Scroll Lock on (bit 6)
}
```

### Zone Mapping (QWERTY Layout)

| Zone | Finger | Keys | Notes |
|------|--------|------|-------|
| **1** | Left Pinky | Q A Z 1 ! \` | Weakest finger |
| **2** | Left Ring | W S X 2 @ | Ring finger |
| **3** | Left Middle | E D C 3 # | Strong finger |
| **4** | Left Index (Inner) | R F V 4 $ | Index inner |
| **5** | Left Index (Outer) | T G B 5 % | Index outer reach |
| **6** | Right Index (Outer) | Y H N 6 ^ | Index outer reach |
| **7** | Right Index (Inner) | U J M 7 & | Index home row |
| **8** | Right Middle | I K , 8 * | Strong finger |
| **9** | Right Ring | O L . 9 ( | Ring finger |
| **10** | Right Pinky | P 0 ) - = [ ] \ / ; ' | Many special chars |
| **11** | Explicit | Space Backspace Delete Enter Tab Escape Shift Ctrl Alt Meta Arrows | Structural keys |

**Zone 11 Modifier Details** (Handedness detection):
- `ShiftLeft` / `ShiftRight`
- `CtrlLeft` / `CtrlRight`
- `AltLeft` / `AltRight`
- `MetaLeft` / `MetaRight`

Important: The SDK may use `event.code` transiently to determine `zoneId` and `keyClass`, but it must not transmit `event.code` or any raw key identity.

### Identity + Context

Keyboard telemetry relies on the shared envelope for identity and context:

- Identity: `identity.device_id`, `identity.session_id`, `identity.session_pulse` (see `features/session-identity-management.md`)
- Context: `context.page.*`, `context.user_agent`, `capabilities.*` (see `features/sdk-data-payload-schema.md`)

The keyboard module must not duplicate these blocks inside `telemetry.keyboard`.

### Field Context

```typescript
interface FieldContext {
  // Field context is optional and must be privacy-safe.
  // It is never collected in redacted regions and never collected for password inputs (which are suppressed entirely).
  //
  // Recommended: emit only coarse, non-content descriptors that help interpret timing.

  field_id_hash: string;              // Hash of stable per-page identifier (never send raw DOM id/name)
  field_kind: 'text'|'email'|'tel'|'number'|'search'|'other'|'unknown';
  autocomplete_present: boolean;
  masked_input: boolean;              // True for password-like fields (but note: capture should be suppressed)

  focus_ts_ms: number;                // performance.now() at focus
  blur_ts_ms: number | null;

  // Only bucketed counts; avoid exact lengths to reduce PII leakage.
  keystroke_count_bucket: '0'|'1-5'|'6-20'|'21-50'|'51+';
  backspace_count_bucket: '0'|'1-2'|'3-10'|'11+';
  paste_detected: boolean;
}
```

### Mobile Sensor Snapshots

```typescript
// Device orientation (captured per keystroke on mobile)
interface OrientationSnapshot {
  timestamp: number;                  // performance.now()
  alpha: number;                      // Z-axis rotation (0-360°)
  beta: number;                       // X-axis rotation (-180 to 180°)
  gamma: number;                      // Y-axis rotation (-90 to 90°)
  absolute: boolean;
}

// Device motion (acceleration during typing)
interface MotionSnapshot {
  timestamp: number;
  accelerationX: number;              // m/s² (motion while typing)
  accelerationY: number;
  accelerationZ: number;
  accelerationIncludingGravityX: number;
  accelerationIncludingGravityY: number;
  accelerationIncludingGravityZ: number;
  rotationRateAlpha: number;          // deg/s
  rotationRateBeta: number;
  rotationRateGamma: number;
  interval: number;                   // Sampling interval (ms)
}

// Ambient light (affects screen visibility, typing speed)
interface AmbientLightSnapshot {
  timestamp: number;
  illuminance: number;                // Lux (0-10000+)
}

// Screen orientation changes
interface ScreenOrientationSnapshot {
  timestamp: number;
  type: string;                       // "portrait-primary", "landscape-primary", etc.
  angle: number;                      // 0, 90, 180, 270
}
```

### Timing Cross-Validation

```typescript
// Multiple timing sources per keystroke (clock drift detection)
interface TimingSnapshot {
  performanceNow: number;             // performance.now()
  eventTimeStamp: number;             // event.timeStamp (DOMHighResTimeStamp)
  dateNow: number;                    // Date.now() (Unix ms)
}
```

### Keyboard State Snapshots

```typescript
// Keyboard hardware/software state changes during session
interface KeyboardStateSnapshot {
  timestamp: number;
  capsLockOn: boolean;
  numLockOn: boolean;
  scrollLockOn: boolean;
  imeActive: boolean;                 // Input Method Editor active
  imeLanguage: string | null;         // "ja", "zh-CN", etc.
  keyboardLayout: string | null;      // "QWERTY", "AZERTY", etc.
  keyboardRepeatDelay: number | null; // OS keyboard repeat delay (ms)
  keyboardRepeatRate: number | null;  // OS keyboard repeat rate (ms)
}
```

---

## API Payload Structure

**Canonical Wire Schema:** `features/sdk-data-payload-schema.md`

Keyboard telemetry is embedded into the shared payload envelope under `telemetry.keyboard`. The keyboard module must not transmit typed characters or raw key identity. It transmits only the fixed-length tuples described in this doc, plus privacy-safe suppression counters via `privacy.suppression`.

Example (trimmed):

```json
{
  "schema_version": "kbio.telemetry.v1",
  "payload_id": "2f6b6b0a-3fb0-4e8d-8f74-1f24a7e5f3a3",
  "app_id": "app_123",
  "sdk": { "name": "kbio-web", "version": "1.0.0", "instance_id": "c7f6f5a2-8d3d-44a6-9c4a-7d39f6e2a111" },
  "created_at": "2026-01-31T21:15:10.000Z",
  "mode": "single_event",
  "action": "login_submit",
  "action_timestamp_ms": 1738367710000,
  "identity": { "device_id": "dev_...", "session_id": "sess_...", "session_pulse": 1 },
  "context": { "page": { "url": "https://example.com/login", "loaded_at": 1738367709000 } },
  "privacy": { "consent_state": "granted", "collection_tier": "standard", "suppression": { "keyboard_suppressed_events": 12 } },
  "capabilities": { "input": { "keyboard": true } },
  "telemetry": {
    "keyboard": {
      "batch_id": "kb_k_...",
      "events": [
        [11, "NAV_EDIT", "ENTER", 1738367709000, 1234.12, 1235.01, 0.5, "STD", 0],
        [4, "ALPHA", "ALPHA", 1738367709000, 1300.22, 1301.02, 0.5, "STD", 8]
      ]
    }
  }
}
```

---

## Implementation Architecture

### Pure Keyboard Event Collector

```typescript
class KeyboardEventCollector {
  private originTimestamp: number;
  private sessionContext: SessionContext;
  private buffer: KeystrokeEvent[] = [];

  initialize() {
    this.originTimestamp = Date.now();
    this.sessionContext = this.captureSessionContext();

    // Attach keyboard listeners only
    document.addEventListener('keydown', this.onKeyDown, true);
    document.addEventListener('keyup', this.onKeyUp, true);
    document.addEventListener('paste', this.onPaste, true);

    // Field focus tracking
    document.addEventListener('focus', this.onFieldFocus, true);
    document.addEventListener('blur', this.onFieldBlur, true);

    // Mobile sensors (if available)
    if (this.isMobile()) {
      this.initMobileSensors();
    }
  }

  onKeyDown(event: KeyboardEvent) {
    const timestamp = performance.now();
    // event.code is used locally for mapping/pairing only; it is never transmitted.
    const zoneId = ZoneMapper.getZone(event.code);
    const type = ZoneMapper.getType(event.code);
    const keyClass = this.getKeyClass(event);
    const pressure = this.getPressure(event);
    const source = this.getSource(event);
    const flags = this.buildFlags(event);

    // Create tuple (keyup pending)
    const tuple: KeystrokeEvent = [
      zoneId,
      type,
      keyClass,
      this.originTimestamp,
      timestamp,
      0,  // keyup pending
      pressure,
      source,
      flags
    ];

    // Capture mobile sensor snapshot
    if (this.isMobile()) {
      this.captureMobileSensors(timestamp);
    }

    // Capture timing snapshot (clock drift detection)
    this.captureTimingSnapshot(timestamp, event.timeStamp);

    // Buffer event (NO processing)
    this.buffer.push(tuple);

    // Flush if buffer full
    if (this.buffer.length >= 100) {
      this.flush();
    }
  }

  onKeyUp(event: KeyboardEvent) {
    const timestamp = performance.now();

    // Find matching keydown, update keyup timestamp
    const pendingEvent = this.findPending(event.code);
    if (pendingEvent) {
      pendingEvent[5] = timestamp;  // Set keyup timestamp
    }

    // NO calculation of dwell time (backend does this)
  }

  // NO aggregation, NO analysis, just collect and send
}
```

### Zone Mapper (Simple Lookup)

```typescript
class ZoneMapper {
  private static readonly ZONE_MAP: Record<string, number> = {
    // Zone 1: Left Pinky
    'KeyQ': 1, 'KeyA': 1, 'KeyZ': 1, 'Digit1': 1, 'Backquote': 1,
    // Zone 2: Left Ring
    'KeyW': 2, 'KeyS': 2, 'KeyX': 2, 'Digit2': 2,
    // ... (complete mapping)
    // Zone 11: Explicit
    'Space': 11, 'Backspace': 11, 'Enter': 11,
    'ShiftLeft': 11, 'ShiftRight': 11,
    // ...
  };

  static getZone(code: string): number {
    return this.ZONE_MAP[code] || 0;
  }
}
```

---

## Technical Implementation

### Architecture Overview

The keyboard module is split into three responsibilities:

1. `KeyboardCollector`: captures keydown/keyup and builds compact tuples
2. `ZoneMapper` + `KeyClassifier`: derive `zoneId` and `keyClass` locally
3. `Buffer`: stores tuples and hands them to Transport on flush

No analysis occurs on the client beyond mapping/classification needed to avoid collecting content.

### Integration Points

**Integration: Privacy, Consent, and Compliance Controls**
- Interaction Type: Depends on
- Changes Required: Suppression rules + consent gating apply before buffering.
- Impact Assessment: High
- Backward Compatibility: Improves privacy; may reduce telemetry inside sensitive inputs.

**Integration: Session & Identity Management**
- Interaction Type: Depends on
- Changes Required: Attach session/device/user context to payload envelopes; do not store user PII.
- Impact Assessment: Medium
- Backward Compatibility: Additive.

**Integration: SDK Transport (Batching/Retry)**
- Interaction Type: Depends on
- Changes Required: Keyboard buffers must be flushed via Transport; avoid per-event network calls.
- Impact Assessment: Medium
- Backward Compatibility: Additive.

**Integration: Cross-Browser and Cross-Device Support**
- Interaction Type: Depends on
- Changes Required: Normalize event handling; handle mobile virtual keyboards and composition events safely.
- Impact Assessment: Medium

---

## Edge Cases & Error Scenarios

1. **IME composition**
   - Behavior: Mark `COMPOSED` flag; do not attempt to infer text; continue timing capture.
2. **Autofill / password managers**
   - Behavior: No keystrokes may occur; module should not fabricate events.
3. **Script-generated events**
   - Behavior: Mark `UNTRUSTED` (if detectable); backend uses this as a risk signal.
4. **Key repeat**
   - Behavior: Mark `REPEAT`; backend can model repeats as behavior, but avoid overcounting.
5. **Focus changes**
   - Behavior: Avoid capturing in redacted regions; handle blur/focus without throwing.

---

## Test Cases

### Unit Tests

**Test: Key identity never transmitted**
- Given: a `KeyboardEvent` with `code='KeyA'`
- When: event is captured
- Then: tuple contains zoneId + KeyClass only; does not include 'KeyA' or 'a'

**Test: Redaction suppression**
- Given: event target is `input[type=password]`
- When: keydown occurs
- Then: no tuple is buffered; suppression counter increments

### Integration Tests

**Test: Flush serializes tuples**
- Given: buffered tuples exist
- When: transport flush runs
- Then: payload includes compact arrays and expected counts; no DOM fields or raw key identity

### Performance Tests

**Test: Hot path overhead**
- Given: simulated typing 200 WPM
- Then: no long tasks attributable to keyboard collector; average per-event handler <2ms

---

## Security & Privacy

- No key content, no key identity, no DOM values.
- Suppression is enforced at capture-time for sensitive inputs and redacted regions.
- Module must not trigger permission prompts.

---

## Monitoring & Observability

- Expose counters via diagnostics:
  - captured events
  - suppressed events (by reason: consent, redaction, sensitive input)
- Expose capability notes (e.g., IME support, composition events observed).

## Backend Analysis (All Processing)

Backend receives raw keyboard events and performs:

1. **Timing Calculations**
   - Dwell time: `keyup - keydown`
   - Flight time: `keydown[n] - keyup[n-1]`
   - Inter-key intervals
   - Typing speed (WPM)

2. **Behavioral Pattern Extraction**
   - Digraph timing distributions
   - Trigraph timing
   - Zone transition 11×11 matrix
   - Same-finger penalty detection
   - Hand-alternation bonus detection

3. **Statistical Analysis**
   - Rhythm entropy (Shannon)
   - Coefficient of variation
   - Percentile distributions
   - Zone frequency analysis
   - Error rate calculation

4. **Advanced Signal Processing**
   - FFT periodicity detection
   - Burst/pause detection
   - Pressure variance analysis
   - Mobile sensor correlation

5. **Bot Detection (99.5%+ Accuracy)**
   - Inhuman consistency (CoV <5%)
   - Perfect periodicity (FFT spikes)
   - Missing biomechanical patterns
   - Zero thinking pauses
   - Script injection (`UNTRUSTED` flag)

6. **User Re-Identification (99.2%+ Accuracy)**
   - Behavioral fingerprint generation
   - Fuzzy matching to baseline
   - Drift detection

7. **Fraud Detection**
   - Account takeover
   - Fraud rings
   - Credential stuffing
   - Synthetic identities

---

## Success Metrics

**Data Collection:**
- 99%+ event capture rate
- <2ms overhead per keystroke
- Zero dropped events
- 100% privacy compliance

**Backend Processing:**
- 99.5%+ bot detection accuracy
- 99.2%+ user re-ID accuracy
- <1% false positive rate
- <100ms backend processing time

---

## Conclusion

**Pure keyboard-only data collection** with 100+ signals per keystroke:

✅ **Raw timing**: Sub-millisecond precision, multiple sources
✅ **Zone mapping**: 11 anatomical zones, finger positions
✅ **Touch pressure**: Mobile keyboard biometric signal
✅ **Field context**: 40+ anonymous field interaction signals
✅ **Mobile sensors**: Orientation, motion, light during typing
✅ **Environmental**: Network, battery, viewport context
✅ **ZERO processing**: All analysis on backend
✅ **Complete privacy**: Zero keystroke content, only metadata

**Focus: Keyboard events only. Mouse tracking handled by separate module.**
