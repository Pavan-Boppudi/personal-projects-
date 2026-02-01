# US-2: Gesture segmentation + 12-field tuple generation

**Feature**: Mouse/Pointer Gesture Biometrics Data Collection
**Size**: L
**Phase**: MVP
**Dependencies**: US-1

## Description

As a fraud analyst, I want pointer movement to be summarized as fixed-length gesture tuples (12 fields) so the backend can model behavior without receiving raw movement traces or screen content.

## Acceptance Criteria

- [ ] Gestures are segmented by inactivity threshold, click boundary, or max duration cap
- [ ] Noise is filtered (discard tiny gestures, insufficient samples)
- [ ] Tuple fields are computed as specified (duration, path length, displacement, velocities, curvature, tremor, etc.)
- [ ] Standard tier never serializes raw coordinates

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Implement gesture segmentation (M)
  - idle_threshold_ms (default 500ms)
  - max_duration_ms (default 5000ms)
  - click_type classification

- [ ] Implement feature computation (M)
  - Compute path length and displacement from transient coordinates
  - Compute velocity/accel peaks, curvature ratio, tremor proxy, overshoot proxy
  - Ensure numeric stability and bounds

- [ ] Serialize gesture tuples (S)
  - Fixed-length array of 12 numbers
  - Ensure schema compatibility

### Integration & Hardening Additions

- [ ] **Wire config + defaults** (S) - Connect to config, validate inputs, and document defaults.
- [ ] **Diagnostics counters + reason codes** (S) - Add bounded counters and stable reason codes for degraded paths.
- [ ] **Fail-safe wrappers** (S) - Guard external API calls with safe wrappers/timeouts (where applicable).
- [ ] **Privacy/consent gating** (S) - Ensure capture-time suppression and tiering are enforced consistently.
- [ ] **Size/perf budgets** (S) - Ensure bounded memory/queue usage and hot-path work stays minimal.
- [ ] **Test harness coverage** (M) - Add/expand unit + integration tests for happy/error/edge/perf/privacy paths.
- [ ] **Docs + examples** (XS) - Update docs/readme snippets and include an integration example if relevant.
- [ ] **Cross-browser validation** (S) - Verify behavior on Chrome/Firefox/Safari and record known quirks.
- [ ] **Telemetry/schema validation** (S) - Ensure output conforms to schema and stays within byte budgets.

## Test Cases

### Happy Path

- **TC-001**: Simple gesture produces one 12-field tuple
- **TC-002**: Inactivity threshold ends gesture and emits tuple
- **TC-003**: Click boundary ends gesture and sets click_type appropriately

### Error Cases

- **TC-010**: Feature computation throws due to NaN/inf => gesture dropped and counter increments

### Edge Cases

- **TC-020**: Gestures with path_length < 5 dropped as noise
- **TC-021**: Gestures with <2 samples dropped
- **TC-022**: Max duration cap forces gesture end and emits capped tuple

### Privacy Tests

- **TC-040**: Serialized payload contains no x/y arrays or element identifiers

### Additional Coverage (Audit)

- **TC-EX-001**: US-2: Gesture segmentation + 12-field tuple generation works in default configuration without errors.
- **TC-EX-002**: US-2: Gesture segmentation + 12-field tuple generation works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-2: Gesture segmentation + 12-field tuple generation produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-2: Gesture segmentation + 12-field tuple generation throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-2: Gesture segmentation + 12-field tuple generation stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-2: Gesture segmentation + 12-field tuple generation (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).
- **TC-EX-050**: Keyboard-only navigation and default browser behaviors are unaffected (no preventDefault by default).
- **TC-EX-051**: Cross-browser behavior verified on Chrome/Firefox/Safari with graceful fallbacks.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Curvature/tremor are derived proxies; document exact formulas and bounds so backend can interpret consistently.
