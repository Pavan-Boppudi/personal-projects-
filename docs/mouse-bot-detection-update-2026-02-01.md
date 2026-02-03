# Mouse/Gesture Bot Detection Update (2026-02-01)

**Status:** Implemented  
**Owner:** KBio Engineering Team  
**Scope:** Backend rules, SDK telemetry, UI rule explanations, and docs

---

## Summary

This update expands mouse/gesture bot detection with additional high-value signals, adds missing telemetry fields to the Web SDK, and updates the demo UI to explain every rule in detail. It also updates docs and test coverage to reflect the new signals.

---

## What Changed

### 1) New mouse/gesture bot rules (MBOT-21 .. MBOT-26)
Added six new rules to capture deterministic velocity profiles, timing/path quantization, missing overshoot corrections, and excessive gesture rate:

- **MBOT-21 Uniform Velocity**: avg velocity CV too low across gestures.
- **MBOT-22 Flat Peak/Average Velocity Ratio**: peak velocity too close to average.
- **MBOT-23 Duration Quantization**: gesture durations collapse into a single bin.
- **MBOT-24 Path Length Quantization**: repeated path lengths across gestures.
- **MBOT-25 Overshoot Missing**: long gestures rarely overshoot/correct.
- **MBOT-26 Gesture Rate Too High**: gestures per second exceed threshold.

These are implemented in `backend/api/features/_29_mouse_bot_detection/_03_scoring.py`.

### 2) SDK telemetry now includes scroll delta + trusted flag
Mouse gesture tuples expanded from 12 to **14 fields**:

```
[origin_ts_ms, duration_ms, path_length_px, displacement_px, avg_velocity_px_ms,
 peak_velocity_px_ms, peak_accel_px_ms2, jerk_energy, curvature_ratio, tremor,
 overshoot, click_type, scroll_delta_px, trusted]
```

Updates include:
- **`scroll_delta_px`**: absolute wheel delta normalized to pixels.
- **`trusted`**: 1 if `event.isTrusted` across the gesture lifecycle, else 0.

Implemented in `sdk-js/src/index.ts`.

### 3) Scoring refinements
Additional scoring changes in `backend/api/features/_29_mouse_bot_detection/_03_scoring.py`:

- Exclude scroll gestures from movement-only metrics to avoid skew.
- Click interval CV excludes scroll click type (avoid false cadence triggers).
- Scroll delta mode ratio uses explicit scroll delta if present.
- Input trust is read from tuples or dict payloads.
- Added new components (`avg_velocity_cv`, `peak_avg_ratio_mean`, `duration_mode_ratio`,
  `path_length_mode_ratio`, `overshoot_rate`).

### 4) UI rule explanations
The demo UI now contains **full, per-rule explanations** for keyboard and mouse rules,
including the new MBOT-21..26 entries.

Updated file: `demo-nextjs/app/bot-detection/page.tsx`.

### 5) Docs updated
Updated to reflect the new telemetry tuple shape and fields:

- `docs/mouse-telemetry-web-sdk.md`
- `docs/telemetry-signal-determinism.md`
- `features/mouse-gesture-bot-detection-signals.md` (new rules + thresholds)

### 6) Tests updated
New unit tests added for:
- Duration quantization (MBOT-23)
- Overshoot missing (MBOT-25)

Updated file: `backend/api/features/_29_mouse_bot_detection/tests/test_scoring.py`.

---

## Threshold Defaults Added

Initial defaults added to config + docs:

- `AVG_VELOCITY_CV_MIN = 0.08`
- `PEAK_AVG_RATIO_MIN = 1.10`
- `DURATION_MODE_RATIO_MAX = 0.60`
- `PATH_LENGTH_MODE_RATIO_MAX = 0.60`
- `DURATION_BIN_MS = 16`
- `PATH_LENGTH_BIN_PX = 5`
- `OVERSHOOT_RATE_MIN = 0.10`
- `OVERSHOOT_MIN_RATIO = 0.02`
- `OVERSHOOT_LONG_DISPLACEMENT_MIN = 120`
- `GESTURES_PER_SECOND_MAX = 20`

These are **initial** and should be tuned per org traffic mix.

---

## Breaking Change / Migration Notes

The mouse gesture tuple length changed from **12 -> 14** fields.

If any downstream parser assumes 12 fields, it must be updated to:
- ignore the last 2 fields if not used, or
- read `scroll_delta_px` and `trusted` explicitly.

---

## Files Modified

- `backend/api/features/_29_mouse_bot_detection/_03_scoring.py`
- `backend/api/features/_29_mouse_bot_detection/tests/test_scoring.py`
- `sdk-js/src/index.ts`
- `features/mouse-gesture-bot-detection-signals.md`
- `demo-nextjs/app/bot-detection/page.tsx`
- `docs/mouse-telemetry-web-sdk.md`
- `docs/telemetry-signal-determinism.md`

---

## Suggested Follow-ups

- Run unit tests: `python -m pytest backend/api/features/_29_mouse_bot_detection/tests/test_scoring.py`
- Update any external SDK consumers or analytics pipelines that assume 12-field tuples.
- Tune new thresholds using production telemetry distributions.
