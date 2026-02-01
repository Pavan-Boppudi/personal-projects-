# Continuous Authentication & Event Modes - JavaScript SDK

**Status:** Draft
**Priority:** Critical
**Owner:** kbio Engineering Team
**Created:** 2026-01-30
**Last Updated:** 2026-01-31

---

## Overview

### Summary

**Dual-Mode Transmission System**: Flexible data transmission architecture supporting two distinct collection strategies—**Continuous Authentication Mode** (auto-send behavioral data every N seconds for real-time risk scoring) and **Single Event Mode** (collect data passively but only transmit on critical user actions like login, signup, fund transfer). Both modes operate simultaneously when configured, collecting identical behavioral biometrics data (keyboard, mouse, device fingerprinting) but triggering transmissions at different times. Continuous mode enables proactive fraud detection by streaming behavioral patterns during normal browsing, while Single Event mode reduces network overhead by deferring transmission until high-risk actions occur—ensuring every critical transaction has complete behavioral context without constant transmission. Configuration-driven (via `auto_send`, `send_interval`, `critical_actions`) allowing per-page customization (e.g., continuous auth on dashboard, single events on login page).

### Problem Statement

Different application contexts require different data transmission strategies:

**Scenario 1: Real-Time Continuous Monitoring**
- **Use Case:** User browsing dashboard, admin panel, sensitive pages
- **Requirement:** Continuous behavioral analysis to detect account takeover mid-session
- **Problem:** Waiting for user action (button click) means delayed fraud detection
- **Solution:** Auto-send behavioral data every 10-30 seconds (continuous authentication)

**Scenario 2: Event-Driven Analysis**
- **Use Case:** Login, signup, fund transfer, password change
- **Requirement:** Behavioral context for critical actions
- **Problem:** Continuous transmission wastes bandwidth on low-risk browsing
- **Solution:** Collect data passively, transmit only when critical action occurs (single event mode)

**Scenario 3: Hybrid Approach**
- **Use Case:** Banking application—monitor dashboard continuously, capture login events
- **Requirement:** Both real-time monitoring AND event-driven analysis
- **Problem:** Need both modes active simultaneously
- **Solution:** Enable both `auto_send: true` AND `critical_actions: [...]`

Organizations need a **flexible transmission architecture** that:
- Supports continuous authentication (proactive monitoring)
- Supports single event mode (event-driven analysis)
- Allows both modes simultaneously (hybrid)
- Enables per-page configuration (continuous on dashboard, single events on login)
- Maintains data integrity (no data loss between modes)
- Optimizes network usage (configurable intervals, batch transmission)

### Goals

**Primary Goals:**

1. **Continuous Authentication Mode**:
   - Auto-send behavioral data every N seconds (configurable via `send_interval`)
   - Enabled via `auto_send: true` configuration
   - Transmits all collected data since last transmission (keyboard events, mouse gestures, device context)
   - Resets collection buffers after each transmission (fresh data for next interval)
   - Increments session pulse on each transmission
   - Enables real-time fraud detection (backend receives stream of behavioral data)

2. **Single Event Mode**:
   - Collect data continuously but DO NOT auto-transmit
   - Transmit only when critical action occurs (configured via `critical_actions`)
   - Critical action examples: login button click, signup form submit, fund transfer button
   - Transmission includes ALL data collected since page load or last transmission
   - Critical action name included in transmission payload (`action: 'login_attempt'`)
   - Enables high-fidelity event analysis (complete behavioral context for critical actions)

3. **Hybrid Mode (Both Enabled)**:
   - Both continuous auth AND single events active simultaneously
   - Continuous auth timer runs in background (sends data every N seconds)
   - Critical actions also trigger immediate transmission (doesn't wait for timer)
   - Example: Dashboard sends data every 10s (continuous) + Transfer button click sends immediately (single event)
   - More transmissions but maximum coverage (real-time + event-driven)

4. **Page-Specific Mode Configuration**:
   - Configure modes per-page via `page_configs`
   - Example: `/login` page uses single event mode (wait for login button)
   - Example: `/dashboard` page uses continuous auth mode (auto-send every 10s)
   - Example: `/checkout` uses hybrid mode (continuous monitoring + checkout button event)
   - URL-based configuration (exact match, prefix match, regex)

5. **Data Collection Continuity**:
   - Data collection NEVER stops (keyboard, mouse, device signals always collected)
   - Only transmission timing changes between modes
   - Buffers maintain data integrity (no events lost)
   - Session pulse increments correctly across both modes

6. **Payload Reset Strategy**:
   - After transmission (continuous or event), clear collection buffers
   - Start fresh collection for next transmission
   - Prevents duplicate data transmission
   - Exception: If transmission fails, retry with same data (don't discard)

**Secondary Goals:**

- Minimize network overhead (batch transmission, configurable intervals)
- Prevent data loss (retry failed transmissions)
- Optimize payload size (efficient serialization)
- Support offline mode (buffer data when network unavailable)
- Provide transmission status API (for application monitoring)

### Non-Goals

- **Backend analysis:** SDK only transmits data, backend performs fraud detection
- **Risk scoring:** SDK doesn't calculate risk scores, backend ML systems do this
- **Real-time blocking:** SDK doesn't block user actions based on fraud scores
- **Adaptive intervals:** SDK doesn't auto-adjust send_interval based on behavior (static config)

---

## User Stories

### Primary User Story

**As a** fraud detection system,
**I want** continuous behavioral data streams during user sessions AND complete behavioral context for critical actions,
**So that** I can detect account takeover in real-time while also performing high-fidelity analysis of login attempts, fund transfers, and other high-risk events.

### Additional User Stories

1. **As a** banking application,
   **I want** continuous authentication on the dashboard (auto-send every 10s) but single event mode on the login page (wait for login button),
   **So that** I can monitor authenticated sessions continuously while reducing network traffic during unauthenticated browsing.

2. **As a** security engineer,
   **I want** to collect behavioral data on every page but only transmit when specific actions occur (login, signup, transfer),
   **So that** I can analyze user behavior leading up to critical actions without constant network transmission.

3. **As a** performance engineer,
   **I want** configurable transmission intervals (5s, 10s, 30s),
   **So that** I can optimize network usage based on application requirements and backend capacity.

4. **As a** backend ML system,
   **I want** every transmission to include session pulse, timestamp, and action name (if event-triggered),
   **So that** I can sequence events correctly and distinguish continuous auth transmissions from event-driven transmissions.

5. **As a** fraud analyst,
   **I want** complete behavioral context for login attempts (all keyboard/mouse events before login button click),
   **So that** I can detect credential stuffing bots, mouse recording replay, and other automated attacks.

---

## Functional Requirements

### Core Functionality

#### 1. Continuous Authentication Mode

**Behavior:**
- When `auto_send: true` (default)
- SDK starts timer with interval = `send_interval` (default: 10000ms = 10s)
- Every `send_interval` milliseconds:
  1. Collect all buffered data (keyboard events, mouse gestures, device context)
  2. Get identity context (device/session ids + pulse; optional user hashes if integrator provided them)
  3. Increment session pulse (exactly once per payload)
  4. Build canonical wire payload
  5. Send to backend API
  6. Clear collection buffers (start fresh for next interval)
  7. Restart timer

**Payload Structure (Continuous Auth):**
```typescript
{
  schema_version: "kbio.telemetry.v1",
  payload_id: "<uuid>",
  app_id: "<app_id>",
  sdk: { name: "kbio-web", version: "1.0.0", instance_id: "<uuid>" },
  created_at: "2026-01-31T20:15:13.000Z",
  mode: "continuous",
  collection_window: { start_ms: 1738360000000, end_ms: 1738360010000 },
  identity: { device_id: "dev_...", session_id: "sess_...", session_pulse: 12 },
  context: { page: { url: "https://example.com/login", title: "Login" } },
  privacy: { consent_state: "granted", collection_tier: "standard" },
  capabilities: { browser: { name: "safari", version: "17.2" } },
  telemetry: {
    keyboard: { batch_id: "kb_k_...", events: [/* tuples */] },
    mouse: { batch_id: "kb_m_...", gestures: [/* tuples */], batch_aggregates: { /* bounded */ } },
    device: { fingerprint_id: "fp_dev_...", signals: { /* bounded */ } },
    network: { fingerprint_id: "fp_net_...", signals: { /* bounded */ } }
  }
}
```

**Timer Management:**
- Timer starts on SDK initialization (if `auto_send: true`)
- Timer pauses when tab hidden (`document.hidden = true`)
- Timer resumes when tab visible
- Timer stops when `auto_send: false` or SDK destroyed

#### 2. Single Event Mode

**Behavior:**
- When `critical_actions: [...]` configured
- SDK attaches event listeners to configured selectors
- Data collection continues normally (keyboard, mouse events buffered)
- NO auto-transmission (no timer running)
- When critical action occurs (e.g., button click):
  1. Collect all buffered data (all events since page load or last transmission)
  2. Get identity context
  3. Increment session pulse
  4. Build canonical wire payload (include `action` + `action_timestamp_ms`)
  5. Send to backend API
  6. Clear collection buffers (start fresh after transmission)

**Payload Structure (Single Event):**
```typescript
{
  schema_version: "kbio.telemetry.v1",
  payload_id: "<uuid>",
  app_id: "<app_id>",
  sdk: { name: "kbio-web", version: "1.0.0", instance_id: "<uuid>" },
  created_at: "2026-01-31T20:15:13.000Z",
  mode: "single_event",
  action: "login_attempt",
  action_timestamp_ms: 1738360000123,
  identity: { device_id: "dev_...", session_id: "sess_...", session_pulse: 13 },
  context: { page: { url: "https://example.com/login", title: "Login" } },
  privacy: { consent_state: "granted", collection_tier: "standard" },
  capabilities: { browser: { name: "chrome", version: "121" } },
  telemetry: { /* same module blocks as continuous */ }
}
```

**Critical Action Handling:**
- Event listeners attached on page load
- Multiple actions can be configured (login, signup, transfer)
- Each action triggers separate transmission
- Action name identifies which event triggered transmission
- URL-specific actions only active on matching pages

#### 3. Hybrid Mode (Both Enabled)

**Behavior:**
- When `auto_send: true` AND `critical_actions: [...]` both configured
- Continuous auth timer runs in background (sends data every `send_interval`)
- Critical action listeners also active
- Both trigger transmissions independently

**Example Timeline:**
```
t=0s:     Page load, start collecting data
t=10s:    Continuous auth transmission #1 (pulse: 1)
          → Send all data, clear buffers, resume collection
t=15s:    User clicks "Transfer" button (critical action)
          → Immediate transmission #2 (pulse: 2, action: 'transfer_funds')
          → Send all data since t=10s, clear buffers
t=20s:    Continuous auth transmission #3 (pulse: 3)
          → Send all data since t=15s, clear buffers
t=30s:    Continuous auth transmission #4 (pulse: 4)
          → ...
```

**Rationale:**
- Continuous auth provides real-time monitoring (detect ATO mid-session)
- Critical actions provide high-fidelity event analysis (complete context for risky actions)
- Slightly higher network usage but maximum coverage

#### 4. Page-Specific Mode Configuration

**Configuration Example:**
```typescript
page_configs: [
  {
    url_pattern: '/login',
    overrides: {
      auto_send: false,                      // Disable continuous auth on login
      critical_actions: [
        { name: 'login_attempt', selector: '#loginBtn', event: 'click' }
      ]
    }
  },
  {
    url_pattern: '/dashboard',
    overrides: {
      auto_send: true,                       // Enable continuous auth on dashboard
      send_interval: 10000                   // Every 10 seconds
    }
  },
  {
    url_pattern: '/transfer',
    overrides: {
      auto_send: true,                       // Hybrid mode on transfer page
      send_interval: 5000,                   // Frequent continuous auth (5s)
      critical_actions: [
        { name: 'transfer_funds', selector: '#transferBtn', event: 'click' }
      ]
    }
  }
]
```

**Behavior:**
- `/login`: Single event mode only (wait for login button)
- `/dashboard`: Continuous auth only (auto-send every 10s)
- `/transfer`: Hybrid mode (continuous every 5s + transfer button event)

#### 5. Data Collection Buffers

**Buffer Management:**

**Keyboard Buffer:**
- Continuously collects keystroke events
- Stored as array of KeystrokeEvent tuples
- Cleared after transmission (continuous or event)

**Mouse Buffer:**
- Continuously collects gesture tuples
- Batch aggregates calculated before transmission
- Cleared after transmission

**Device Fingerprint:**
- Collected once on page load (static signals)
- Environmental signals updated periodically (battery, network)
- Included in first transmission, then only if changed

**Buffer Lifecycle:**
```
Page Load → Start Collection
  ↓
[Keyboard Buffer] + [Mouse Buffer] + [Device Context]
  ↓
Transmission Trigger (Timer OR Critical Action)
  ↓
Build Payload (Include All Buffered Data)
  ↓
Send to Backend
  ↓
Clear Buffers (Reset to Empty)
  ↓
Resume Collection (Fresh Buffers)
```

### User Flow

#### Flow 1: Continuous Authentication on Dashboard

1. **User logs in** and navigates to `/dashboard`
2. **Page config applied**: `auto_send: true, send_interval: 10000`
3. **SDK starts collecting** keyboard/mouse events
4. **Timer starts** with 10s interval
5. **t=10s**: Timer fires → Transmit collected data (pulse: 1)
6. **Buffers cleared**, resume collection
7. **t=20s**: Timer fires → Transmit collected data (pulse: 2)
8. **Continues** every 10s as long as user on page

#### Flow 2: Single Event Mode on Login Page

1. **User visits** `/login` page
2. **Page config applied**: `auto_send: false, critical_actions: [{ name: 'login_attempt', selector: '#loginBtn' }]`
3. **SDK starts collecting** keyboard/mouse events (no auto-send)
4. **User types** username and password (events buffered)
5. **User clicks** `#loginBtn`
6. **Critical action detected** → Immediate transmission (pulse: 1, action: 'login_attempt')
7. **Payload includes** all keyboard/mouse events from page load to button click
8. **Buffers cleared**

#### Flow 3: Hybrid Mode on Transfer Page

1. **User navigates** to `/transfer` page
2. **Page config applied**: `auto_send: true, send_interval: 5000, critical_actions: [{ name: 'transfer_funds', selector: '#transferBtn' }]`
3. **SDK starts collecting** data, **timer starts** (5s interval)
4. **t=5s**: Continuous auth transmission (pulse: 1)
5. **User enters** transfer amount (events buffered after t=5s)
6. **t=8s**: User clicks `#transferBtn` → Immediate transmission (pulse: 2, action: 'transfer_funds')
7. **t=10s**: Timer fires → Continuous auth transmission (pulse: 3)
8. **Both modes active** simultaneously

#### Flow 4: Tab Visibility Change

1. **User on dashboard** with `auto_send: true, send_interval: 10000`
2. **Timer running**, transmitting every 10s
3. **User switches tab** (dashboard tab hidden)
4. **SDK pauses timer** (no transmissions while hidden)
5. **Data collection continues** (events still buffered)
6. **User switches back** to dashboard tab
7. **SDK resumes timer** (transmissions resume)
8. **First transmission after resume** includes all data collected while hidden

#### Flow 5: Network Failure & Retry

1. **Timer fires** → Attempt transmission
2. **Network request fails** (timeout, 500 error)
3. **SDK logs error**: "kbio: Transmission failed, will retry"
4. **Buffers NOT cleared** (data preserved)
5. **Next timer interval** → Retry transmission with same data
6. **Transmission succeeds** → Clear buffers

### Acceptance Criteria

#### Continuous Authentication Mode

✅ **AC1**: Timer starts on SDK initialization when `auto_send: true`
✅ **AC2**: Timer fires every `send_interval` milliseconds
✅ **AC3**: Each timer event triggers transmission with all buffered data
✅ **AC4**: Buffers cleared after successful transmission
✅ **AC5**: Session pulse incremented on each transmission
✅ **AC6**: Payload includes `mode: 'continuous'` field
✅ **AC7**: Timer pauses when tab hidden, resumes when visible

#### Single Event Mode

✅ **AC8**: Event listeners attached for all configured `critical_actions`
✅ **AC9**: Critical action click triggers immediate transmission
✅ **AC10**: Payload includes `mode: 'single_event'` and `action` name
✅ **AC11**: Payload includes ALL data since page load or last transmission
✅ **AC12**: URL-specific actions only active on matching pages
✅ **AC13**: Multiple actions can trigger independently

#### Hybrid Mode

✅ **AC14**: Both timer and event listeners active when both configured
✅ **AC15**: Timer transmissions continue independently of event transmissions
✅ **AC16**: Event transmissions don't reset timer (timer continues)
✅ **AC17**: Session pulse increments correctly across both modes

#### Page-Specific Configuration

✅ **AC18**: Page config overrides applied based on current URL
✅ **AC19**: Mode changes when user navigates between pages
✅ **AC20**: Timer stops when navigating from continuous page to single-event page
✅ **AC21**: Timer starts when navigating from single-event page to continuous page

#### Buffer Management

✅ **AC22**: Data collection continues during entire session (never stops)
✅ **AC23**: Buffers cleared after transmission (continuous or event)
✅ **AC24**: Buffers preserved if transmission fails (retry with same data)
✅ **AC25**: No duplicate data in transmissions

---

## Technical Implementation

### Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                    Transmission Manager                          │
├─────────────────────────────────────────────────────────────────┤
│                                                                   │
│  ┌───────────────────────────────────────────────────────────┐  │
│  │        Continuous Auth Controller                         │  │
│  │                                                           │  │
│  │  - Start timer (send_interval)                           │  │
│  │  - Pause/resume on visibility change                     │  │
│  │  - Trigger transmission on timer fire                    │  │
│  │  - Stop timer when disabled                              │  │
│  └───────────────────────────────────────────────────────────┘  │
│                                                                   │
│  ┌───────────────────────────────────────────────────────────┐  │
│  │        Event Controller (Critical Actions)                │  │
│  │                                                           │  │
│  │  - Attach event listeners to configured selectors       │  │
│  │  - Trigger transmission on action                        │  │
│  │  - Include action name in payload                        │  │
│  │  - URL-based listener activation                         │  │
│  └───────────────────────────────────────────────────────────┘  │
│                                                                   │
│  ┌───────────────────────────────────────────────────────────┐  │
│  │        Payload Builder                                    │  │
│  │                                                           │  │
│  │  - Collect buffered data from all modules               │  │
│  │  - Get identity context (device, session, pulse)        │  │
│  │  - Build unified payload                                 │  │
│  │  - Add mode + action metadata                            │  │
│  └───────────────────────────────────────────────────────────┘  │
│                                                                   │
│  ┌───────────────────────────────────────────────────────────┐  │
│  │        Transmitter                                        │  │
│  │                                                           │  │
│  │  - Send payload to backend API                           │  │
│  │  - Handle network errors (retry)                         │  │
│  │  - Clear buffers on success                              │  │
│  │  - Preserve buffers on failure                           │  │
│  └───────────────────────────────────────────────────────────┘  │
│                                                                   │
└─────────────────────────────────────────────────────────────────┘
         │                 │                 │
         ▼                 ▼                 ▼
┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐
│   Keyboard      │  │   Mouse         │  │   Device        │
│   Buffer        │  │   Buffer        │  │   Context       │
│   (Events)      │  │   (Gestures)    │  │   (Signals)     │
└─────────────────┘  └─────────────────┘  └─────────────────┘
```

### Components Affected

#### New Components

**`src/transmission/TransmissionManager.ts`** (NEW)
- Orchestrate continuous auth and event controllers
- Coordinate transmission triggers
- Manage buffer lifecycle

**`src/transmission/ContinuousAuthController.ts`** (NEW)
- Manage auto-send timer
- Pause/resume on visibility
- Trigger periodic transmissions

**`src/transmission/EventController.ts`** (NEW)
- Attach critical action listeners
- Detect action events
- Trigger event-based transmissions

**`src/transmission/PayloadBuilder.ts`** (NEW)
- Collect data from all buffers
- Build unified transmission payload
- Add identity context and metadata

**`src/transmission/Transmitter.ts`** (MODIFIED - enhanced)
- Send payload to backend
- Handle retries
- Clear/preserve buffers based on success

#### Modified Components

**`src/collectors/KeyboardCollector.ts`** (MODIFIED)
- Expose `getBufferedEvents()` method
- Expose `clearBuffer()` method

**`src/collectors/MouseCollector.ts`** (MODIFIED)
- Expose `getBufferedGestures()` method
- Expose `clearBuffer()` method

**`src/identity/IdentityManager.ts`** (MODIFIED)
- `getIdentityContext()` increments session pulse

### Data Model

#### Transmission Payload Structure

**Canonical Wire Schema:** `features/sdk-data-payload-schema.md` (`schemas/kbio-telemetry-payload.schema.json`)

This feature’s payload builder should output a structure that maps cleanly into the canonical wire envelope (schema versioning, privacy audit record, and capability matrix included on every payload).

```typescript
interface KbioTelemetryPayloadV1 {
  // Schema + SDK identity
  schema_version: "kbio.telemetry.v1";
  payload_id: string; // UUIDv4
  app_id: string;
  sdk: { name: "kbio-web"; version: string; instance_id: string };
  created_at: string; // ISO-8601 UTC

  // Transmission metadata
  mode: "continuous" | "single_event";
  action?: string; // required if mode=single_event
  action_timestamp_ms?: number; // required if mode=single_event
  collection_window?: { start_ms: number; end_ms: number };

  // Shared context
  identity: { device_id: string; session_id: string; session_pulse: number; user?: { user_id_hash?: string; user_handle_hash?: string } };
  context: { page: { url: string; title?: string; referrer?: string; loaded_at?: number }; user_agent?: string; locale?: string; timezone?: string };
  privacy: object;
  capabilities: object;

  // Module telemetry (buffers flushed into the envelope)
  telemetry: {
    keyboard?: { batch_id: string; events: any[] };
    mouse?: { batch_id: string; gestures: any[]; batch_aggregates?: object };
    device?: { fingerprint_id: string; signals: object; missing_signals?: any[] };
    network?: { fingerprint_id: string; signals: object; missing_signals?: any[] };
  };

  // Optional delivery/debug metadata
  transport?: object;
  diagnostics?: object;
  integrity?: object;
}
```

Note: internal SDK types may use camelCase, but the **wire payload must be snake_case** to match the canonical schema.

### API Changes

#### New Internal APIs

**`TransmissionManager.triggerTransmission(source: 'timer' | 'event', action?: string): Promise<void>`**
- Trigger transmission from either continuous auth or event
- Build payload, send, clear buffers

**`ContinuousAuthController.start(): void`**
- Start continuous auth timer

**`ContinuousAuthController.stop(): void`**
- Stop continuous auth timer

**`EventController.attachCriticalActions(actions: CriticalAction[]): void`**
- Attach event listeners for critical actions

**`PayloadBuilder.buildPayload(mode: 'continuous' | 'single_event', action?: string): TransmissionPayload`**
- Collect all buffered data and build unified payload

**`KeyboardCollector.getBufferedEvents(): KeystrokeEvent[]`**
- Return all buffered keyboard events

**`KeyboardCollector.clearBuffer(): void`**
- Clear keyboard event buffer

**`MouseCollector.getBufferedGestures(): GestureTuple[]`**
- Return all buffered mouse gestures

**`MouseCollector.clearBuffer(): void`**
- Clear mouse gesture buffer

### Implementation Details

#### Continuous Auth Controller

```typescript
class ContinuousAuthController {
  private timerId: number | null = null;
  private sendInterval: number;
  private autoSend: boolean;
  private isPaused: boolean = false;

  constructor(config: { autoSend: boolean; sendInterval: number }) {
    this.autoSend = config.autoSend;
    this.sendInterval = config.sendInterval;

    // Listen for visibility changes
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.pause();
      } else {
        this.resume();
      }
    });
  }

  start(): void {
    if (!this.autoSend || this.timerId !== null) return;

    this.timerId = window.setInterval(() => {
      if (!this.isPaused) {
        this.onTimerFire();
      }
    }, this.sendInterval);

    console.log(`kbio: Continuous auth started (interval: ${this.sendInterval}ms)`);
  }

  stop(): void {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
      console.log('kbio: Continuous auth stopped');
    }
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
    TransmissionManager.triggerTransmission('timer');
  }
}
```

#### Event Controller

```typescript
class EventController {
  private criticalActions: CriticalAction[] = [];
  private attachedListeners: Map<HTMLElement, () => void> = new Map();

  attachCriticalActions(actions: CriticalAction[]): void {
    // Remove old listeners
    this.detachAllListeners();

    this.criticalActions = actions;

    // Attach new listeners
    for (const action of actions) {
      this.attachActionListener(action);
    }
  }

  private attachActionListener(action: CriticalAction): void {
    // Check if URL matches (if url/url_pattern specified)
    if (action.url && !window.location.pathname.includes(action.url)) {
      return; // Not on matching page
    }
    if (action.url_pattern && !action.url_pattern.test(window.location.pathname)) {
      return; // Not on matching page
    }

    // Find element
    if (!action.selector) {
      console.warn(`kbio: Critical action '${action.name}' has no selector`);
      return;
    }

    const elements = document.querySelectorAll(action.selector);
    if (elements.length === 0) {
      console.warn(`kbio: No elements found for selector: ${action.selector}`);
      return;
    }

    // Attach listener to all matching elements
    for (const element of Array.from(elements)) {
      const eventType = action.event || 'click';
      const listener = () => this.onActionTriggered(action);

      element.addEventListener(eventType, listener);
      this.attachedListeners.set(element as HTMLElement, listener);

      console.log(`kbio: Attached '${action.name}' listener to ${action.selector}`);
    }
  }

  private onActionTriggered(action: CriticalAction): void {
    console.log(`kbio: Critical action triggered: ${action.name}`);
    TransmissionManager.triggerTransmission('event', action.name);
  }

  private detachAllListeners(): void {
    for (const [element, listener] of this.attachedListeners.entries()) {
      element.removeEventListener('click', listener);
    }
    this.attachedListeners.clear();
  }
}
```

#### Payload Builder

```typescript
class PayloadBuilder {
  buildPayload(
    mode: 'continuous' | 'single_event',
    action?: string
  ): KbioTelemetryPayloadV1 {
    // IdentityManager increments session_pulse exactly once per payload.
    const identity = IdentityManager.getIdentityAndIncrementPulse();

    const nowMs = Date.now();
    const collectionStartMs = this.getCollectionStartTime();

    // Collect module buffers/snapshots (module-specific tier/consent gating happens inside each collector).
    const keyboard = KeyboardCollector.flush(); // -> { batch_id, events } or null
    const mouse = MouseCollector.flush();       // -> { batch_id, gestures, batch_aggregates? } or null
    const device = DeviceCollector.snapshot();  // -> { fingerprint_id, signals, missing_signals? } or null
    const network = NetworkCollector.snapshot(); // -> { fingerprint_id, signals, missing_signals? } or null

    const payload: KbioTelemetryPayloadV1 = {
      schema_version: "kbio.telemetry.v1",
      payload_id: crypto.randomUUID(),
      app_id: this.config.app_id,
      sdk: this.getSdkBlock(),
      created_at: new Date().toISOString(),
      mode,
      collection_window: { start_ms: collectionStartMs, end_ms: nowMs },
      identity,
      context: {
        page: {
          // Normalize: strip query/hash by default (see features/sdk-data-payload-schema.md).
          url: UrlNormalizer.normalizedUrl(),
          title: document.title,
          referrer: UrlNormalizer.normalizedReferrer()
        }
      },
      privacy: PrivacyManager.getAuditRecord(),
      capabilities: CapabilitiesCollector.getMatrix(),
      telemetry: {}
    };

    if (mode === "single_event") {
      // Schema requires action + action_timestamp_ms for single_event.
      payload.action = action || "unspecified_action";
      payload.action_timestamp_ms = nowMs;
    }

    if (keyboard) payload.telemetry.keyboard = keyboard;
    if (mouse) payload.telemetry.mouse = mouse;
    if (device) payload.telemetry.device = device;
    if (network) payload.telemetry.network = network;

    return payload;
  }

  private generateBatchId(): string {
    return `batch-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  private getCollectionStartTime(): number {
    // Get timestamp of last transmission (or page load if first transmission)
    return TransmissionManager.getLastTransmissionTime() || this.getPageLoadTime();
  }

  private getPageLoadTime(): number {
    // Prefer timeOrigin over deprecated performance.timing in modern browsers.
    return Math.floor(performance.timeOrigin || Date.now());
  }
}
```

#### Transmission Manager

```typescript
class TransmissionManager {
  private continuousAuthController: ContinuousAuthController;
  private eventController: EventController;
  private payloadBuilder: PayloadBuilder;
  private transmitter: Transmitter;
  private lastTransmissionTime: number = Date.now();

  initialize(config: KbioConfig): void {
    this.payloadBuilder = new PayloadBuilder();
    this.transmitter = new Transmitter(config);

    // Initialize continuous auth
    this.continuousAuthController = new ContinuousAuthController({
      autoSend: config.auto_send !== undefined ? config.auto_send : true,
      sendInterval: config.send_interval || 10000
    });

    if (config.auto_send !== false) {
      this.continuousAuthController.start();
    }

    // Initialize event controller
    this.eventController = new EventController();
    if (config.critical_actions && config.critical_actions.length > 0) {
      this.eventController.attachCriticalActions(config.critical_actions);
    }
  }

  async triggerTransmission(
    source: 'timer' | 'event',
    action?: string
  ): Promise<void> {
    const mode = source === 'timer' ? 'continuous' : 'single_event';

    try {
      // Build payload
      const payload = this.payloadBuilder.buildPayload(mode, action);

      // Send to backend
      await this.transmitter.send(payload);

      // On success, clear buffers
      this.clearBuffers();

      // Update last transmission time
      this.lastTransmissionTime = Date.now();

      console.log(`kbio: Transmission successful (mode: ${mode}, pulse: ${payload.identity.session_pulse})`);
    } catch (error) {
      console.error(`kbio: Transmission failed (mode: ${mode})`, error);
      // Buffers NOT cleared (will retry next time)
    }
  }

  private clearBuffers(): void {
    KeyboardCollector.clearBuffer();
    MouseCollector.clearBuffer();
    // Device fingerprint not cleared (static signals)
  }

  getLastTransmissionTime(): number {
    return this.lastTransmissionTime;
  }

  updateConfig(config: Partial<KbioConfig>): void {
    // Update continuous auth
    if (config.auto_send !== undefined || config.send_interval !== undefined) {
      this.continuousAuthController.stop();
      this.continuousAuthController = new ContinuousAuthController({
        autoSend: config.auto_send !== undefined ? config.auto_send : true,
        sendInterval: config.send_interval || 10000
      });
      if (config.auto_send !== false) {
        this.continuousAuthController.start();
      }
    }

    // Update critical actions
    if (config.critical_actions) {
      this.eventController.attachCriticalActions(config.critical_actions);
    }
  }
}
```

### Dependencies

**Internal Dependencies:**
- Depends on: IdentityManager (identity context)
- Depends on: KeyboardCollector, MouseCollector, DeviceFingerprintCollector (buffered data)
- Depends on: ConfigManager (transmission settings)
- Depends on: Transport (queueing, retry, flush semantics)
- Depends on: PrivacyManager (consent gating, opt-out behavior)

**External Dependencies:**
- None (uses native browser APIs via Transport: timers, fetch/sendBeacon)

---

## Integration Points

### Integration: Session & Identity Management

**Reference:** `features/session-identity-management.md`

**Interaction Type:** Depends on

**Integration:**
- Every transmission calls `IdentityManager.getIdentityContext()`
- Session pulse incremented on each transmission (continuous or event)
- Identity context included in every payload

**Changes Required:** None (IdentityManager already designed for this)

**Impact:** Low

---

### Integration: SDK Configuration & Initialization

**Reference:** `features/sdk-configuration-initialization.md`

**Interaction Type:** Depends on

**Integration:**
- TransmissionManager configured via `auto_send`, `send_interval`, `critical_actions`
- Page-specific configs change transmission behavior per page

**Changes Required:** None (ConfigManager already designed for this)

**Impact:** Low

---

### Integration: All Collection Modules

**Reference:** Multiple feature files

**Interaction Type:** Extends

**Integration:**
- Collectors expose `getBufferedEvents()` and `clearBuffer()` methods
- TransmissionManager reads buffers, clears after transmission

**Changes Required:**
- Add buffer access methods to collectors

**Impact:** Medium (collectors need buffer management APIs)

---

### Integration: SDK Transport (Batching/Queueing/Retry)

**Reference:** `features/sdk-transport-batching-retry.md`

**Interaction Type:** Depends on

**Integration:**
- TransmissionManager does not call `fetch` directly
- TransmissionManager hands payload(s) to Transport:
  - enqueue payload
  - schedule send / immediate send (critical action)
  - `flush()` on-demand

**Changes Required:**
- Refactor TransmissionManager to use Transport for sending + retries + offline queue

**Impact:** High (centralizes reliability and backpressure)

---

### Integration: Privacy, Consent, and Compliance Controls

**Reference:** `features/privacy-consent-compliance-controls.md`

**Interaction Type:** Depends on

**Integration:**
- If consent is required but not granted, TransmissionManager must not enqueue/transmit payloads
- On consent denied / opt-out, TransmissionManager stops timers and clears buffers/queue (policy-driven)
- Payload envelopes must include privacy audit metadata (consent state, suppression counters)

**Changes Required:**
- Add consent checks to timer + critical-action send paths

**Impact:** High (privacy gating is cross-cutting)

---

## Edge Cases & Error Scenarios

### Edge Cases

#### EC1: Timer Fires But No Data Collected

**Scenario:** Continuous auth timer fires but user hasn't typed or moved mouse
**Behavior:** Empty payload (no keyboard/mouse data)
**Handling:** Send payload anyway (still includes identity context, device signals)

#### EC2: Critical Action Before First Auto-Send

**Scenario:** User clicks login button 3 seconds after page load (before first 10s auto-send)
**Behavior:** Event transmission includes all data since page load
**Handling:** Expected behavior (complete context for login attempt)

#### EC3: Multiple Critical Actions in Quick Succession

**Scenario:** User clicks two critical action buttons within 1 second
**Behavior:** Two separate transmissions (pulse: N, pulse: N+1)
**Handling:** Each action gets own transmission with incremental pulse

#### EC4: Page Navigation During Transmission

**Scenario:** User navigates to new page while transmission in progress
**Behavior:** In-flight request may be aborted by page unload
**Handling:** Transport should attempt best-effort delivery:
- enqueue before send
- try `sendBeacon`/`fetch({ keepalive: true })` on `pagehide`
- if delivery fails, queued payload persists (when storage allows)

#### EC5: Tab Hidden for Extended Period

**Scenario:** User switches to different tab for 5 minutes (timer paused)
**Behavior:** No transmissions while hidden, data continues buffering
**Handling:** On tab resume, transmission must respect transport caps:
- if payload exceeds `transport.max_batch_bytes`, split into multiple envelopes
- apply backpressure/adaptive sampling if queue grows (see `features/sdk-adaptive-sampling-backpressure.md`)

#### EC6: Auto-Send and Critical Action at Same Time

**Scenario:** Timer fires at exactly same moment as critical action click
**Behavior:** Two transmissions triggered simultaneously
**Handling:** Race condition—second transmission may have empty data (buffers cleared by first)

#### EC7: Network Offline During Transmission

**Scenario:** User offline, transmission fails
**Behavior:** Buffers preserved, retry on next interval
**Handling:** Expected behavior (offline resilience)

#### EC8: Simultaneous Auto-Send and Critical Action

**Scenario:** Timer fires at exact moment user clicks critical action button
**Behavior:** Both transmissions queued, second sees empty buffers
**Handling:** Serialize transmissions, second waits for first to complete

#### EC9: Timer Fires During Page Unload

**Scenario:** User navigates away while timer callback executing
**Behavior:** fetch() request cancelled by browser during unload
**Handling:** Acceptable data loss, new page starts fresh session

#### EC10: Storage Quota Exceeded for Buffered Data

**Scenario:** Large data buffers exceed browser memory limits (rare)
**Behavior:** Buffer writes may fail or truncate
**Handling:** Implement hard caps + backpressure:
- cap per-module buffers and drop oldest overflow (increment `integrity.dropped_counts`)
- if persistent queue storage fails, fall back to memory queue
- if payload exceeds `transport.max_batch_bytes`, split into multiple envelopes

#### EC11: Browser Throttles setInterval When Battery Low

**Scenario:** Mobile browser extends interval to 60s+ for power saving
**Behavior:** Transmissions delayed beyond configured interval
**Handling:** Expected behavior, no mitigation (browser constraint)

#### EC12: User Rapidly Switches Between Pages with Different Configs

**Scenario:** User navigates login → dashboard → transfer in <5s
**Behavior:** Config changes, timers stop/start, listeners reattach
**Handling:** Clean up previous page timers/listeners on navigation

#### EC13: BFCache Restore (pageshow persisted)

**Scenario:** User navigates back/forward and the page is restored from BFCache
**Behavior:** Timers/listeners may still exist if not handled carefully
**Handling:** On `pageshow` with `persisted=true`, SDK must:
- avoid double-registering event listeners
- resume timers only once
- ensure `session_pulse` remains monotonic for that tab session

---

## Error Scenarios

### Transmission Errors

**ERR1: Network Timeout**
```
kbio: Transmission failed (network timeout). Will retry in 10s.
```
**Cause:** Backend unreachable or slow response
**Recovery:** Preserve buffers, retry on next interval

**ERR2: HTTP 500 Server Error**
```
kbio: Transmission failed (HTTP 500). Will retry in 10s.
```
**Cause:** Backend service error
**Recovery:** Preserve buffers, retry on next interval

**ERR3: HTTP 429 Rate Limited**
```
kbio: Transmission rate limited (HTTP 429). Backing off 30s.
```
**Cause:** Too many requests to backend
**Recovery:** Exponential backoff, preserve buffers

**ERR4: HTTP 401 Unauthorized**
```
kbio: Transmission rejected (HTTP 401). Invalid API key.
```
**Cause:** Invalid or missing API key
**Recovery:** Stop transmissions, log critical error

**ERR5: Payload Too Large (413)**
```
kbio: Payload exceeds size limit (HTTP 413). Truncating data.
```
**Cause:** Excessive buffered data (tab hidden for long period)
**Recovery:** Split payload into chunks or truncate old data

### Configuration Errors

**ERR6: Critical Action Selector Not Found**
```
kbio: Critical action selector '#loginBtn' not found on page
```
**Cause:** DOM element doesn't exist (wrong selector or page structure changed)
**Recovery:** Log warning, continue without that listener

**ERR7: Invalid Send Interval**
```
kbio: Invalid send_interval (must be >= 1000ms). Using default 10000ms.
```
**Cause:** send_interval < 1000 or non-numeric
**Recovery:** Fallback to default interval

**ERR8: Critical Action Missing Name**
```
kbio: Critical action configuration missing required 'name' field
```
**Cause:** Misconfigured critical_actions array
**Recovery:** Skip invalid action, log warning

### Runtime Errors

**ERR9: JSON Serialization Failed**
```
kbio: Failed to serialize transmission payload. Data may contain circular refs.
```
**Cause:** Circular references or unserializable data in buffers
**Recovery:** Skip problematic data, send partial payload

**ERR10: Timer Creation Failed**
```
kbio: Failed to start continuous auth timer. setInterval not available.
```
**Cause:** Browser doesn't support setInterval (extremely rare) or CSP violation
**Recovery:** Fallback to single event mode only

---

## Security Considerations

### Timer Tampering Prevention
- Timer state managed internally, not exposed to window object
- Transmission triggers validated before execution
- Session pulse increments client-side (exactly once per payload); backend validates monotonicity and detects gaps/resets

### Payload Integrity Validation
- Backend validates payload structure and required fields
- Timestamp validation (reject stale/future transmissions)
- Session pulse sequence validation (detect gaps/resets)

### Sensitive Data Protection
- **No keystroke content transmitted** (only timing/metadata)
- No raw user identifiers transmitted by default; optional user linkage is via explicit hashed identifiers (see `features/session-identity-management.md`)
- Device signals exclude sensitive APIs (geolocation, camera)
- API key transmitted via secure headers only (not in payload)

### Backend Rate Limiting
- Per-device rate limits (max transmissions per minute)
- Per-session rate limits (detect abnormal burst patterns)
- IP-based rate limiting for additional protection

---

## Privacy Considerations

### Data Minimization
- **No keystroke content captured or transmitted** (timing patterns only)
- No raw mouse/touch coordinates transmitted in standard tier (only biomechanical gesture tuples)
- Device fingerprint uses non-invasive signals (no media devices)

### User Control
- Integrator controls user linkage explicitly via `kbio.identify({ user_id_hash, user_handle_hash })` and `kbio.clearIdentity()`
- Configurable data retention periods on backend
- Session data expires after configurable TTL (default: 24 hours)

### Transparency
- Clear documentation of collected data types
- No background transmission without explicit SDK initialization
- All transmissions visible in browser DevTools Network tab

---

## Performance Metrics

### Transmission Payload Size
- **Typical payload:** <50KB (10s of keyboard/mouse data)
- **Max payload:** <200KB (extended hidden tab scenario)
- **Empty payload:** ~2KB (identity + device context only)

### Timer Precision
- **Target precision:** ±100ms from configured interval
- **Browser throttling:** May extend to ±1000ms when tab hidden
- **Actual variance:** ±50ms on desktop, ±200ms on mobile

### Buffer Memory Usage
- **Typical memory:** <1MB for 10s collection window
- **Max buffer memory:** <5MB (enforced limit, auto-flush at threshold)
- **Memory per event:** ~100 bytes keyboard event, ~50 bytes gesture tuple

### Network Overhead
- **Bandwidth per hour:** ~360KB at 10s intervals (continuous auth)
- **Single event mode:** <50KB per critical action
- **Compression:** gzip reduces payloads by ~60-70%

---

## Test Cases

### Unit Tests

#### Test: Continuous Auth Timer Starts

**Given:** SDK initialized with `auto_send: true, send_interval: 5000`
**When:** SDK initializes
**Then:** Timer started with 5000ms interval

#### Test: Continuous Auth Timer Fires

**Given:** Timer running with 5000ms interval
**When:** 5000ms elapses
**Then:** Transmission triggered with `mode: 'continuous'`

#### Test: Timer Pauses on Tab Hidden

**Given:** Timer running
**When:** User switches tab (document.hidden = true)
**Then:** Timer paused, no transmissions while hidden

#### Test: Timer Resumes on Tab Visible

**Given:** Timer paused (tab hidden)
**When:** User switches back (document.hidden = false)
**Then:** Timer resumes, next interval triggers transmission

#### Test: Critical Action Listener Attached

**Given:** Config with `critical_actions: [{ name: 'login', selector: '#loginBtn' }]`
**When:** SDK initializes
**Then:** Click listener attached to `#loginBtn`

#### Test: Critical Action Triggers Transmission

**Given:** Critical action listener attached to `#loginBtn`
**When:** User clicks `#loginBtn`
**Then:** Transmission triggered with `mode: 'single_event', action: 'login'`

#### Test: Buffers Cleared After Successful Transmission

**Given:** Keyboard buffer has 50 events, mouse buffer has 20 gestures
**When:** Transmission succeeds
**Then:** Both buffers cleared (length = 0)

#### Test: Buffers Preserved After Failed Transmission

**Given:** Keyboard buffer has 50 events
**When:** Transmission fails (network error)
**Then:** Keyboard buffer still has 50 events (not cleared)

### Integration Tests

#### Test: Continuous Auth on Dashboard

**Given:** User on `/dashboard` with `auto_send: true, send_interval: 5000`
**When:** User interacts (typing, mouse movement) for 15 seconds
**Then:**
- Transmission at t=5s (pulse: 1)
- Transmission at t=10s (pulse: 2)
- Transmission at t=15s (pulse: 3)

#### Test: Single Event on Login Page

**Given:** User on `/login` with `auto_send: false, critical_actions: [{ name: 'login', selector: '#loginBtn' }]`
**When:** User types username/password, clicks login button
**Then:**
- NO transmissions before button click
- Transmission on button click (pulse: 1, action: 'login')
- Payload includes ALL keyboard/mouse events

#### Test: Hybrid Mode

**Given:** Config with `auto_send: true, send_interval: 5000, critical_actions: [{ name: 'transfer', selector: '#transferBtn' }]`
**When:** User interacts for 8 seconds, clicks transfer button at t=8s
**Then:**
- Transmission at t=5s (pulse: 1, mode: 'continuous')
- Transmission at t=8s (pulse: 2, mode: 'single_event', action: 'transfer')
- Transmission at t=10s (pulse: 3, mode: 'continuous')

#### Test: Page Navigation Changes Mode

**Given:** User on `/login` (single event mode)
**When:** User navigates to `/dashboard` (continuous auth mode)
**Then:**
- Timer stopped on `/login`
- Timer started on `/dashboard`
- Transmissions begin every N seconds on dashboard

### End-to-End Tests

#### Test: Complete Continuous Auth Session

**Given:** User logs in and browses dashboard
**When:**
1. User logs in (event transmission)
2. User navigates to dashboard (continuous auth starts)
3. User interacts for 30 seconds
**Then:**
- Login transmission: pulse 1, mode: 'single_event', action: 'login'
- Dashboard transmissions: pulse 2, 3, 4 (every 10s), mode: 'continuous'
- All transmissions include identity context

#### Test: Network Failure Recovery

**Given:** Continuous auth enabled, network becomes unavailable
**When:**
1. Timer fires at t=10s → transmission fails (network offline)
2. Data continues buffering
3. Timer fires at t=20s → network back online → transmission succeeds
**Then:**
- Transmission at t=20s includes data from t=0s to t=20s (20 seconds of data)
- Buffers cleared after successful transmission

### Performance Tests

#### Test: Transmission Overhead

**Given:** Continuous auth with 5s interval
**When:** Monitor performance for 1 minute
**Then:**
- Each transmission completes <100ms
- No memory leaks
- No frame drops during transmission

---

## Conclusion

**Continuous Authentication & Event Modes** provides flexible, configurable transmission strategies:

✅ **Continuous Auth:** Real-time monitoring via auto-send every N seconds
✅ **Single Event Mode:** Event-driven analysis with complete behavioral context
✅ **Hybrid Mode:** Both modes simultaneously for maximum coverage
✅ **Page-Specific Config:** Different modes per page (login vs dashboard)
✅ **Buffer Management:** Reliable data collection, clear/preserve based on success
✅ **Visibility Handling:** Pause/resume on tab switching
✅ **Network Resilience:** Retry failed transmissions

**Enables:**
- Proactive fraud detection (continuous auth detects ATO mid-session)
- High-fidelity event analysis (single events capture complete context)
- Optimized network usage (configurable intervals, event-driven transmission)
- Flexible deployment (per-page mode configuration)
- Reliable data delivery (retry on failure, no data loss)
