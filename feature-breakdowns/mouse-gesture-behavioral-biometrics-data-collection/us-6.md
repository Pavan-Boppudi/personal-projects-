# US-6: Cross-browser pointer vs touch consistency tests

**Feature**: Mouse/Pointer Gesture Biometrics Data Collection
**Size**: M
**Phase**: MVP
**Dependencies**: Cross-browser

## Description

As an SDK maintainer, I need a clear cross-browser test matrix proving that pointer, mouse, and touch inputs produce consistent gesture tuples and privacy guarantees across major engines (Chromium, Gecko, WebKit).

## Acceptance Criteria

- [ ] Test suite covers at minimum: Chrome, Firefox, Safari; plus mobile (iOS Safari, Android Chrome) where possible.
- [ ] For a controlled synthetic gesture, tuple fields remain within defined tolerances across event sources (pointer vs mouse vs touch).
- [ ] Privacy invariants hold in every browser: no coordinates/DOM selectors in serialized payload.
- [ ] Gesture segmentation rules behave consistently: idle threshold, click boundary, max duration cap, noise filtering.
- [ ] Event listener strategy is validated: passive listeners, no preventDefault by default, no scroll jank regressions.

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

### Define Cross-Browser Invariants

- [ ] **Document invariants & tolerances** (S) - What must match exactly vs within epsilon:
  - tuple length always 12
  - click_type mapping rules
  - duration and displacement within tolerance (browser timestamp differences)

### Automated Test Matrix

- [ ] **Add unit tests for normalization layer** (M) - PointerEvents path vs fallback path produce the same internal sample shape.
- [ ] **Add integration tests for gesture segmentation** (M) - Same gesture sequence → same segmentation boundaries across browsers.
- [ ] **Add integration tests for click_type** (M) - left/right/middle/wheel/tap.
- [ ] **Add privacy assertions** (S) - Serialized payload contains no coordinate keys/arrays in every scenario.

### Manual / CI Guidance (if automation not available)

- [ ] **Create a manual test checklist** (S) - Steps for Safari/iOS simulators where automation is limited.
- [ ] **Record known engine quirks** (S) - e.g., Safari wheel delta units, PointerEvents availability, touch event timing.

### Integration & Hardening Additions

- [ ] **Wire config + defaults** (S) - Connect to config, validate inputs, and document defaults.
- [ ] **Diagnostics counters + reason codes** (S) - Add bounded counters and stable reason codes for degraded paths.
- [ ] **Fail-safe wrappers** (S) - Guard external API calls with safe wrappers/timeouts (where applicable).
- [ ] **Privacy/consent gating** (S) - Ensure capture-time suppression and tiering are enforced consistently.
- [ ] **Size/perf budgets** (S) - Ensure bounded memory/queue usage and hot-path work stays minimal.
- [ ] **Test harness coverage** (M) - Add/expand unit + integration tests for happy/error/edge/perf/privacy paths.
- [ ] **Docs + examples** (XS) - Update docs/readme snippets and include an integration example if relevant.

## Test Cases

### Browser Coverage

- **TC-001**: Chrome desktop: PointerEvents path produces valid tuples and payload.
- **TC-002**: Firefox desktop: PointerEvents path produces valid tuples and payload.
- **TC-003**: Safari desktop: fallback path produces valid tuples and payload.
- **TC-004**: Android Chrome: touch path produces valid tuples and payload.
- **TC-005**: iOS Safari: touch path produces valid tuples and payload (manual if needed).

### Consistency / Tolerances

- **TC-010**: Same synthetic straight-line gesture: compare `path_length_px`, `displacement_px`, and `duration_ms` within tolerance across engines.
- **TC-011**: Same curved gesture: compare `curvature_ratio` within tolerance across engines.
- **TC-012**: Same gesture with a click boundary: verify segmentation ends at click and click_type is set consistently.

### Segmentation Rules

- **TC-020**: Inactivity > idle_threshold_ms ends gesture in all engines.
- **TC-021**: Noise filter drops tiny gestures (path_length < 5) in all engines.
- **TC-022**: Max duration cap forces gesture end at configured limit in all engines.

### Privacy Invariants

- **TC-030**: Assert serialized payload contains no `x`, `y`, `clientX`, `clientY`, no arrays of points, no selectors.

### Performance

- **TC-040**: High-frequency pointermove on Chrome: sampling throttle holds effective work bounded.
- **TC-041**: Passive listeners verified: scrolling while capturing does not regress scroll performance.

### Additional Coverage (Audit)

- **TC-EX-001**: US-6: Cross-browser pointer vs touch consistency tests works in default configuration without errors.
- **TC-EX-002**: US-6: Cross-browser pointer vs touch consistency tests works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-6: Cross-browser pointer vs touch consistency tests produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-6: Cross-browser pointer vs touch consistency tests throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-6: Cross-browser pointer vs touch consistency tests stays within budgets (no long tasks attributable to SDK).

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Treat Safari/WebKit differences as first-class; tests should encode tolerances rather than assuming identical raw event timing.
