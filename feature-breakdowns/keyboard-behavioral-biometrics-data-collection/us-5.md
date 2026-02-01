# US-5: Capture Mobile Sensor Data

**Feature**: Keyboard Behavioral Biometrics Data Collection
**Size**: L
**Phase**: V1
**Dependencies**: US-2

## Description

As a fraud detection system, I need passive mobile sensor snapshots during typing (orientation, motion, ambient light, screen orientation) so that backend ML can correlate typing timing with device movement and environment, without prompting for permissions and without doing client-side analysis.

## Acceptance Criteria

- [ ] Sensor collection is only active when `privacy.collection_tier=extended` and keyboard capture is allowed (not suppressed / consent granted where required).
- [ ] SDK never triggers permissions prompts (e.g., never calls `DeviceMotionEvent.requestPermission()`).
- [ ] When supported, SDK records best-effort snapshots using the spec shapes:
  - `OrientationSnapshot`
  - `MotionSnapshot`
  - `AmbientLightSnapshot`
  - `ScreenOrientationSnapshot`
- [ ] When unsupported or permission-gated, the SDK omits sensor data and records bounded diagnostics reason codes.
- [ ] Sensor sampling is bounded:
  - no more than one snapshot per keystroke per sensor type
  - optional throttling to a configurable max rate (e.g., 10–20 Hz) even during very fast typing
- [ ] Collection stops (or reduces) when the document is hidden to reduce overhead and avoid background work.
- [ ] No PII, typed content, or raw DOM values are ever captured as part of sensor collection.

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

### Configuration & Gating

- [ ] **Add config flag(s)** (S) - `privacy.collection_tier` must be honored; optional `collectors.keyboard.sensors.enabled`.
- [ ] **Implement `shouldCollectSensors()`** (S) - True only for `extended` tier + allowed collection state.
- [ ] **Add per-sensor enable flags** (S) - Allow turning off motion vs orientation vs ambient light independently.

### Orientation (DeviceOrientationEvent)

- [ ] **Attach `deviceorientation` listener** (S) - Best-effort, passive; do not call permission APIs.
- [ ] **Normalize snapshot** (S) - Emit `{timestamp, alpha, beta, gamma, absolute}` with numeric bounds or null omission if values missing.
- [ ] **Store latest reading** (XS) - Keep last reading in memory for use at keystroke time.

### Motion (DeviceMotionEvent)

- [ ] **Detect permission-gated iOS** (S) - If `DeviceMotionEvent.requestPermission` exists, treat as unsupported (do not call).
- [ ] **Attach `devicemotion` listener** (S) - Best-effort; capture acceleration/rotation fields if present.
- [ ] **Store latest reading** (XS) - Keep last reading in memory for use at keystroke time.

### Ambient Light (AmbientLightSensor or fallback)

- [ ] **Try `AmbientLightSensor`** (S) - Instantiate only if available; wrap in try/catch; do not prompt.
- [ ] **Capture `illuminance`** (XS) - Store latest lux value with timestamp when sensor emits.
- [ ] **Handle SecurityError/NotAllowedError** (S) - Record diagnostics reason and disable sensor.

### Screen Orientation

- [ ] **Listen to screen orientation changes** (S) - `screen.orientation.onchange` or `window.orientationchange` fallback.
- [ ] **Record snapshot** (S) - `{timestamp, type, angle}`.

### Keystroke-Time Snapshot Capture (No Analysis)

- [ ] **Implement `captureSensorSnapshotsForKeystroke(ts)`** (M) - On each allowed keystroke:
  - copy the latest available reading for each enabled sensor
  - assign `timestamp = ts` or use the sensor reading timestamp (spec uses `performance.now()` timestamps)
  - append to per-batch arrays without computing aggregates
- [ ] **Throttle snapshot frequency** (M) - Optional max snapshots/sec to cap overhead on very fast typing.

### Lifecycle & Performance

- [ ] **Pause/resume on visibility** (S) - Stop listeners or stop emitting snapshots when `document.hidden=true`.
- [ ] **Bound memory growth** (S) - Keep only batch-local arrays that flush with the keyboard buffer; no unbounded retention.
- [ ] **Diagnostics counters** (S) - `sensors.enabled`, `sensors.unsupported.*`, `sensors.samples_emitted.*`.

## Test Cases

### Happy Path (Android / Chrome Mobile)

- **TC-001**: `privacy.collection_tier=extended`; type 20 keys; verify orientation snapshots appended for each key (or throttled per config).
- **TC-002**: Verify motion snapshots include acceleration fields when present.
- **TC-003**: Rotate device while typing; verify `ScreenOrientationSnapshot` emitted on change.
- **TC-004**: Ambient light sensor present; verify `illuminance` emitted and updated over time.

### Tiers & Suppression

- **TC-010**: `privacy.collection_tier=standard`; verify no sensor snapshots emitted.
- **TC-011**: `privacy.collection_tier=minimal`; verify no sensor snapshots emitted.
- **TC-012**: Keyboard capture suppressed (password/redacted/consent denied); verify no sensor snapshots emitted.

### No Permission Prompts

- **TC-020**: On iOS where `DeviceMotionEvent.requestPermission` exists, verify SDK does not call it and records `permission_gated` reason.
- **TC-021**: Verify no UI permission prompt is triggered during init or typing.

### Degraded Environments

- **TC-030**: `DeviceOrientationEvent` missing; verify orientation omitted and diagnostics `unsupported` recorded.
- **TC-031**: `devicemotion` values null/undefined; verify snapshot omitted or values omitted (no NaN in payload).
- **TC-032**: `AmbientLightSensor` constructor throws; verify omission and reason code recorded.

### Edge Cases

- **TC-040**: Rapid typing at 150 WPM; verify snapshot throttling caps emission rate when configured.
- **TC-041**: Tab hidden; verify sensor emissions pause and resume on visibility restore.
- **TC-042**: Sensor emits at high frequency; verify SDK stores only latest reading (no unbounded queue).

### Performance

- **TC-050**: p95 keystroke handler time stays within budget with sensors enabled (extended tier).
- **TC-051**: CPU usage does not spike when sensors are unsupported (fast fail).

### Privacy / Security

- **TC-060**: Verify payload contains only numeric sensor values and timestamps (no DOM strings, no identifiers).
- **TC-061**: Verify diagnostics do not log raw sensor streams in production mode (only counters / reason codes).

### Additional Coverage (Audit)

- **TC-EX-001**: US-5: Capture Mobile Sensor Data works in default configuration without errors.
- **TC-EX-002**: US-5: Capture Mobile Sensor Data works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-5: Capture Mobile Sensor Data produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-5: Capture Mobile Sensor Data throws; SDK degrades safely and records reason code.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Treat iOS permission-gated motion/orientation as unsupported; never prompt users.
- Do not compute aggregates (no smoothing, no variance); backend owns all analysis.
