# Feature: Mouse/Pointer Gesture Biometrics Data Collection

**Feature ID**: mouse-gesture-behavioral-biometrics-data-collection

## Overview

Privacy-first pointer/touch biometrics collector that emits fixed-length gesture tuples (no raw coordinates, no element selectors) into `telemetry.mouse`. Segments gestures, computes derived features for compression, and stays bounded under load.

## Summary
- **Total User Stories**: 10
- **Total Technical Tasks**: 95+
- **Total Test Cases**: 280+
- **Estimated Complexity**: 7-11 days

## Phase Breakdown
- **MVP**: 6 stories, ~5-7 days
- **V1**: 3 stories, ~2-3 days
- **V2**: 1 story, ~1 day

## User Stories

### MVP Phase

- [US-1: Capture pointer/touch events and normalize input stream](us-1.md) (Size: M, Deps: Privacy + Capabilities)
- [US-2: Gesture segmentation + 12-field tuple generation](us-2.md) (Size: L, Deps: US-1)
- [US-3: Sampling, backpressure, and suppression counters](us-3.md) (Size: M, Deps: US-1, US-2)
- [US-4: `telemetry.mouse` payload integration](us-4.md) (Size: S, Deps: Payload schema)
- [US-5: Consent denied/unknown => zero capture](us-5.md) (Size: S, Deps: Privacy)
- [US-6: Cross-browser pointer vs touch consistency tests](us-6.md) (Size: M, Deps: Cross-browser)

### V1 Phase

- [US-7: Optional batch aggregates](us-7.md) (Size: S, Deps: US-2)
- [US-8: Gesture click_type taxonomy coverage](us-8.md) (Size: S, Deps: US-2)
- [US-9: Accessibility/assistive-tech friendliness](us-9.md) (Size: M, Deps: US-1)

### V2 Phase

- [US-10: Extended-tier richer gesture options](us-10.md) (Size: M, Deps: Privacy tiering)

## Dependency Graph

### Level 0
- US-1

### Level 1
- US-2, US-3, US-4

### Level 2
- US-5, US-6, US-7, US-8, US-9

### Level 3
- US-10

## Technical Architecture

### New Components (Proposed)
- `src/mouse/MouseCollector.ts` - event listeners + buffering
- `src/mouse/GestureSegmenter.ts` - inactivity/click/max-duration segmentation
- `src/mouse/GestureFeatures.ts` - derived feature computation for tuple fields

## Implementation Checklist (SDK/Web)

### Build + Architecture
- [x] Mouse collector class wired into SDK init/update/destroy
- [x] Config defaults + validation for mouse settings
- [ ] Mouse config schema validation test coverage
- [x] Diagnostics counters + stable reason codes (initial)
- [ ] Reason code enumeration documented (mouse-specific)
- [x] Fail-safe / best-effort behavior on errors
- [ ] Byte-size budget checks for `telemetry.mouse` payload

### Privacy + Consent Guardrails
- [x] Capture-time consent gating (no collect when denied/unknown)
- [x] Redaction suppression at target (no DOM selectors)
- [x] Consent transition clears in-memory mouse buffers
- [x] Extended-tier ack guardrail (`privacy.extended_mouse_ack`)
- [x] No raw coordinates serialized
- [ ] Privacy audit checklist documented in repo

### Event Capture + Normalization (US-1)
- [x] Pointer Events path with fallback to mouse/touch
- [x] Passive listeners; no preventDefault by default
- [x] Listener cleanup on destroy
- [x] Capture uses only event-level fields (no DOM selectors)
- [ ] Explicit handling for listener registration failure (diagnostics)

### Segmentation + Tuple Generation (US-2)
- [x] Idle threshold segmentation
- [x] Max-duration segmentation
- [x] Noise filtering for tiny gestures
- [x] 12-field tuple serialization
- [x] Derived metrics (path length, displacement, velocities, curvature, tremor, overshoot)
- [ ] Numeric bounds clamping documented

### Sampling + Backpressure (US-3)
- [x] Sampling throttle (Hz)
- [x] Bounded gesture list with drop policy
- [ ] Drop policy counters mapped to `integrity.dropped_counts.mouse`
- [x] Pagehide partial flush

### Payload Integration (US-4)
- [x] `telemetry.mouse.batch_id` + `gestures` on flush
- [x] Omit `telemetry.mouse` when empty
- [x] Tuple length enforcement
- [x] Non-finite tuple drop
- [ ] Schema conformance test in unit tests

### Consent Gating (US-5)
- [x] Denied/unknown => zero capture
- [x] Suppression counters increment
- [x] Consent revoke clears buffers immediately

### Cross-Browser Testing (US-6)
- [ ] Chrome/Firefox/Safari consistency tests
- [ ] Mobile coverage guidance (iOS Safari / Android Chrome)
- [ ] Tolerance definitions documented

### Aggregates (US-7)
- [x] Optional batch aggregates from tuples only
- [x] Fixed set of aggregate keys
- [x] Bounded aggregate max list
- [ ] Aggregates disabled by default (doc + tests)

### Click Type Taxonomy (US-8)
- [x] Mouse left/right/middle
- [x] Wheel => scroll
- [x] Tap / double tap / long press / swipe
- [x] Conservative fallback for ambiguity
- [x] Multi-touch pinch/rotate in extended tier only

### Accessibility / Non-Invasive (US-9)
- [x] Passive listeners
- [x] No preventDefault by default
- [ ] Keyboard-only navigation checks (manual test)

### Extended Tier (US-10)
- [x] `privacy.collection_tier=extended` + ack required
- [x] Extended multi-touch classification behind ack
- [ ] Optional higher sampling caps guarded in config
- [ ] Extended aggregate set reviewed for privacy

### Tests
- [x] Unit tests: click_type / max-duration segmentation / aggregates
- [ ] Unit tests: double tap / long press / swipe thresholds
- [ ] Unit tests: extended pinch/rotate classification
- [ ] Integration test: payload schema validation

### Docs
- [x] README mouse config options
- [ ] Add mouse section to top-level PRD/doc (if required)

## Checklist Progress Log
- 2026-01-31: MVP implementation started; tests and extended-tier guardrails added; README updated.
