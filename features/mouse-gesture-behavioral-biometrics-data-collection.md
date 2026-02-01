# Mouse/Pointer Gesture Biometrics Data Collection (Web SDK)

**Status:** Draft  
**Priority:** High  
**Owner:** kbio Engineering Team  
**Created:** 2026-01-30  
**Last Updated:** 2026-01-31  

This feature specifies the Web SDK’s privacy-first pointer biometrics collector. It captures **movement biomechanics** as compact tuples, not raw paths, and sends them in the canonical wire payload under `telemetry.mouse` (`features/sdk-data-payload-schema.md`).

Backend ML performs modeling and decisions; the SDK only performs lightweight feature extraction needed to compress telemetry.

---

## Overview

### Summary

- Capture pointer/touch input events.
- Segment them into “gestures” using inactivity/click boundaries.
- Compute a **12-field gesture tuple** summarizing the gesture (duration, path length, velocity/acceleration, curvature, etc.).
- Batch tuples in short windows and optionally compute privacy-safe `batch_aggregates`.

### Goals

1. **No screen content leakage**: never transmit coordinates, element selectors, or DOM content.
2. **High compression**: tuples are fixed-length; batch aggregates are bounded objects.
3. **Minimal latency impact**: per-event work is O(1); heavy work occurs at gesture end or flush.
4. **Consistency across inputs**: pointer/mouse/touch are normalized into the same tuple format.

### Non-Goals

- Client-side bot detection, scoring, or classification.
- Tracking user interactions with specific UI elements.
- Recording full movement traces.

---

## Data Model

### Gesture Tuple (12 Fields)

Wire format (matches `schemas/kbio-telemetry-payload.schema.json`):

```ts
// [origin_ts_ms, duration_ms, path_length_px, displacement_px, avg_velocity_px_ms, peak_velocity_px_ms,
//  peak_accel_px_ms2, jerk_energy, curvature_ratio, tremor, overshoot, click_type]
type GestureTuple = [
  number, // 0: origin_ts_ms (Unix ms)
  number, // 1: duration_ms
  number, // 2: path_length_px
  number, // 3: displacement_px
  number, // 4: avg_velocity_px_ms
  number, // 5: peak_velocity_px_ms
  number, // 6: peak_accel_px_ms2
  number, // 7: jerk_energy
  number, // 8: curvature_ratio
  number, // 9: tremor
  number, // 10: overshoot
  number  // 11: click_type (int 0..10)
];
```

Click type enum (shared contract):

- `0` none
- `1` left click
- `2` right click
- `3` middle click
- `4` scroll
- `5` touch tap
- `6` touch double tap
- `7` touch long press
- `8` swipe
- `9` pinch
- `10` rotate

### Optional Batch Aggregates

`telemetry.mouse.batch_aggregates` may include bounded summaries such as:

- counts (gesture_count, click_count)
- percentiles (duration_ms_p50/p90, velocity_p50/p90)
- rates (gestures_per_second)

Rules:
- Aggregates must be privacy-safe and must not reintroduce per-point coordinates.
- Keep the object shallow and bounded (avoid large arrays).

---

## Wire Payload (telemetry.mouse)

```json
{
  "telemetry": {
    "mouse": {
      "batch_id": "kb_m_...",
      "gestures": [
        [1738360000123, 412, 512.0, 420.5, 1.24, 2.11, 0.18, 0.03, 1.22, 0.13, 0.01, 1]
      ],
      "batch_aggregates": { "gesture_count": 1, "duration_ms_p50": 412 }
    }
  }
}
```

---

## Functional Requirements

### FR1: Consent + Redaction Gating

- If consent is denied/unknown (per config), the collector must collect **zero** mouse telemetry.
- If the pointer is interacting within a redacted region (customer-defined selectors), suppress capture and increment suppression counters (see `privacy.suppression`).

### FR2: Gesture Segmentation

End a gesture when any occurs:
- inactivity > `idle_threshold_ms` (default 500ms)
- click/tap/press boundary
- max duration reached (default 5000ms; force flush)

Filter noise:
- discard gestures with `path_length_px < 5`
- discard gestures with <2 sampled points

### FR3: Coordinate Handling (Privacy)

- Coordinates may be used transiently to compute derived features but must never be serialized into payloads in standard tier.
- If an extended tier ever allows richer artifacts, it must be opt-in and still avoid identifying page content (this spec does not require extended coordinate export).

### FR4: Performance & Backpressure

- Per-event handler must do minimal arithmetic and push into a small ring buffer.
- If buffers exceed max size, drop oldest and increment `integrity.dropped_counts.mouse`.
- Under sustained load, prefer lowering sampling rate or increasing gesture thresholds rather than growing buffers.

---

## Edge Cases & Error Scenarios

1. **Touch devices with passive listeners**
   - Use passive listeners to avoid scroll jank.
   - Never call preventDefault unless customer explicitly requests (default: never).

2. **High-frequency pointermove**
   - Throttle sampling to a configured Hz (e.g., 30Hz) to bound CPU.

3. **Visibility changes / pagehide**
   - On `pagehide`, flush the current partial gesture best-effort (mark it as click_type=0, duration capped).
   - Delivery best-effort via transport (`features/sdk-transport-batching-retry.md`).

4. **Assistive tech / atypical input**
   - Treat unusual cadence as valid; no client-side labeling.

---

## Test Cases

### Unit

1. **No raw coordinates in payload**
   - Given: a sequence of pointer events
   - When: tuples are built and serialized
   - Then: payload has only numeric tuple fields; no x/y arrays or element identifiers

2. **Noise filtering**
   - Given: path_length < 5
   - When: gesture ends
   - Then: gesture dropped; dropped count increments

3. **Backpressure drop policy**
   - Given: buffer full
   - When: new gesture arrives
   - Then: oldest dropped; integrity.dropped_counts.mouse increments

### Integration

1. **Consent denied => no telemetry**
   - Given: consent_state=denied
   - When: pointer activity occurs
   - Then: `telemetry.mouse` absent; suppression counters updated if configured

2. **Cross-browser pointer events**
   - Given: Pointer Events supported vs. fallback mouse/touch
   - When: gestures captured
   - Then: tuples are consistent across both paths

---

## Security, Privacy, & Compliance

- Never collect DOM content or element selectors.
- Never transmit raw coordinates in standard tier.
- Respect consent and redaction at capture time.

---

## Monitoring & Observability

Recommended diagnostics:
- `mouse.gestures_captured`, `mouse.gestures_dropped`
- `mouse.sample_hz_effective`
- `mouse.flush_count`

