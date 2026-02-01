# US-8: Gesture click_type taxonomy coverage

**Feature**: Mouse/Pointer Gesture Biometrics Data Collection
**Size**: S
**Phase**: V1
**Dependencies**: US-2

## Description

As a backend ML consumer, I need gesture tuples to include an accurate `click_type` classification so that different interaction modes (mouse clicks, scroll, touch taps, swipes) can be modeled distinctly without requiring raw traces.

## Acceptance Criteria

- [ ] `click_type` is set to the spec enum (0..10) with conservative best-effort classification:
  - mouse: left/right/middle click
  - wheel: scroll
  - touch: tap, double tap, long press
  - touch gestures: swipe; (pinch/rotate only if confidently detectable)
- [ ] When classification is ambiguous, default to `0` (none) or the least-specific safe type.
- [ ] Classification does not rely on DOM selectors or element identity; it uses only event-level fields and gesture geometry (derived metrics).
- [ ] Classification logic is bounded and does not add heavy work to pointermove hot path.

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

### Mouse Buttons & Wheel

- [ ] **Map mouse buttons** (S) - From `pointerdown/up` (or `mousedown/up`) `button`:
  - 0 → left (1)
  - 1 → middle (3)
  - 2 → right (2)
- [ ] **Wheel → scroll** (S) - Listen to `wheel` and treat as click_type=4 gesture boundary (no per-delta arrays).

### Touch Tap / Double Tap / Long Press

- [ ] **Tap detection** (S) - Touch pointerdown/up within time + displacement thresholds.
- [ ] **Double tap detection** (S) - Two taps within window (e.g., <300ms) and near same location (threshold uses transient coords only).
- [ ] **Long press detection** (S) - Pointerdown held for >N ms with minimal movement.

### Swipe

- [ ] **Swipe detection** (S) - Large displacement + directional movement; classify as click_type=8.

### Pinch / Rotate (Optional, Best-Effort)

- [ ] **Multi-pointer tracking** (M) - If multiple touch pointers are active, compute scale/rotation deltas transiently.
- [ ] **Confidence thresholds** (M) - Only emit pinch (9) / rotate (10) when signal clearly exceeds thresholds; otherwise fall back to swipe/none.

### Diagnostics

- [ ] **Counters** (S) - `mouse.click_type_counts.*`, `mouse.click_type_unknown`.
- [ ] **Reason codes** (S) - `ambiguous_click_type`, `multi_touch_unsupported`.

### Integration & Hardening Additions

- [ ] **Wire config + defaults** (S) - Connect to config, validate inputs, and document defaults.
- [ ] **Diagnostics counters + reason codes** (S) - Add bounded counters and stable reason codes for degraded paths.
- [ ] **Fail-safe wrappers** (S) - Guard external API calls with safe wrappers/timeouts (where applicable).
- [ ] **Privacy/consent gating** (S) - Ensure capture-time suppression and tiering are enforced consistently.
- [ ] **Size/perf budgets** (S) - Ensure bounded memory/queue usage and hot-path work stays minimal.
- [ ] **Test harness coverage** (M) - Add/expand unit + integration tests for happy/error/edge/perf/privacy paths.
- [ ] **Docs + examples** (XS) - Update docs/readme snippets and include an integration example if relevant.

## Test Cases

### Mouse

- **TC-001**: Left click produces gesture with `click_type=1`.
- **TC-002**: Right click produces `click_type=2`.
- **TC-003**: Middle click produces `click_type=3`.

### Wheel

- **TC-010**: Wheel scroll produces `click_type=4` gesture boundary and tuple emitted.

### Touch

- **TC-020**: Single tap produces `click_type=5`.
- **TC-021**: Double tap produces `click_type=6`.
- **TC-022**: Long press produces `click_type=7`.
- **TC-023**: Swipe gesture produces `click_type=8`.

### Multi-touch (Best-Effort)

- **TC-030**: Two-finger pinch clearly detected; produces `click_type=9` (if enabled/implemented).
- **TC-031**: Two-finger rotate clearly detected; produces `click_type=10` (if enabled/implemented).
- **TC-032**: Ambiguous multi-touch; verify falls back to `0` or `8` and records `ambiguous_click_type`.

### Privacy

- **TC-040**: Ensure click_type logic does not serialize any coordinates or element identifiers.

### Performance

- **TC-050**: Under high-frequency pointermove, click_type classification does not add per-move work beyond simple state tracking.

### Additional Coverage (Audit)

- **TC-EX-001**: US-8: Gesture click_type taxonomy coverage works in default configuration without errors.
- **TC-EX-002**: US-8: Gesture click_type taxonomy coverage works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-8: Gesture click_type taxonomy coverage produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-8: Gesture click_type taxonomy coverage throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-8: Gesture click_type taxonomy coverage stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- It is better to under-classify (0/none) than to misclassify confidently; backend can learn from other tuple fields.
