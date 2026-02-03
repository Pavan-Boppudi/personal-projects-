# Mouse/Pointer Gesture Biometrics (Web SDK)

**Status:** Draft  
**Owner:** KBio Engineering Team  
**Last Updated:** 2026-02-01

This document describes the mouse/pointer gesture collector. It captures **gesture-level tuples only** (no coordinates, no selectors, no DOM content).

---

## Config

```ts
initialize({
  mouseTelemetry: {
    enabled: true,
    endpointPath: "/mouse-alpha",
    maxBufferSize: 200,
    flushIntervalMs: 2000,
    idleThresholdMs: 500,
    maxDurationMs: 5000,
    sampleHz: 30,
    minPathPx: 5,
    redactRoutes: ["/payment", "/settings/security"]
  }
});
```

---

## Payload (mouse_alpha)

```json
{
  "device_client_id": "dev_...",
  "fingerprint_id": "fp_m_...",
  "mouse_alpha_payload": {
    "telemetry": {
      "mouse": {
        "batch_id": "kb_m_...",
        "gestures": [
          [1738360000123, 412, 512.0, 420.5, 1.24, 2.11, 0.18, 0.03, 1.22, 0.13, 0.01, 1, 0.0, 1]
        ],
        "batch_aggregates": { "gesture_count": 1, "duration_ms_p50": 412, "velocity_p50": 1.24 },
        "suppression": {
          "mouse_suppressed_events": 2,
          "consent": 0,
          "redacted": 2,
          "route": 0
        },
        "integrity": { "dropped_counts": { "mouse": 0 } }
      }
    }
  },
  "org_id": 1,
  "workspace_id": 1
}
```

Tuple order:
`[origin_ts_ms, duration_ms, path_length_px, displacement_px, avg_velocity_px_ms, peak_velocity_px_ms, peak_accel_px_ms2, jerk_energy, curvature_ratio, tremor, overshoot, click_type, scroll_delta_px, trusted]`

Notes:
- `scroll_delta_px` is absolute wheel delta normalized to pixels (0 for non-scroll gestures).
- `trusted` is 1 if the originating event was trusted (`event.isTrusted`), else 0.

---

## Privacy & suppression

Gesture capture is **suppressed** when:

- consent is not granted
- pointer is inside `.kbio-redact` or `[data-kbio-redact="true"]`
- route is in `mouseTelemetry.redactRoutes`

No raw coordinates are ever sent.
