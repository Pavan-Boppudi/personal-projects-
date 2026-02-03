# Mouse and Gesture Bot Detection Signals and Scoring

**Status:** Draft
**Priority:** Critical
**Owner:** kbio Engineering Team
**Created:** 2026-02-01
**Last Updated:** 2026-02-01

---

## Overview

### Summary
Rule-based mouse and gesture bot detection that flags non-human motion patterns, overly deterministic movement, and automation artifacts. Outputs a mouse/gesture bot score with explainable rule flags.

### Problem Statement
Bots can simulate cursor movement and gestures but often produce unnaturally smooth paths, uniform timing, or perfectly repeated motion profiles. We need deterministic signals that detect scripted mouse/touch behavior without capturing content.

### Goals
- Detect overly smooth or overly random mouse/gesture patterns.
- Detect automation artifacts and scripted input generation.
- Produce a 0-100 bot score with rule explanations.
- Run in realtime and be privacy-safe.

### Non-Goals
- Client-side detection or blocking.
- UI content capture or DOM scraping.
- Model training (handled separately).

---

## User Stories

### Primary User Story
**As a** security engineer,
**I want** mouse/gesture bot signals,
**So that** I can detect scripted cursor movement and touch automation.

---

## Functional Requirements

### Core Functionality
1. **Ingest** mouse/touch telemetry from batches or mouse alpha storage.
2. **Clean and normalize** motion metrics before rule evaluation.
3. **Compute** mouse/gesture bot signals (smoothness, curvature, timing, repetition).
4. **Evaluate** deterministic rules and produce flags.
5. **Compute** a bot score with confidence.
6. **Persist** scores and rule flags.

### Acceptance Criteria
- [ ] Data cleaning runs before rule evaluation.
- [ ] Rules detect overly consistent and overly erratic motion.
- [ ] Output includes rule flags + component scores.
- [ ] Score is normalized 0-100.

---

## Signal Groups and Rules

### A) Smoothness and Jitter
- **Overly smooth paths:** extremely low curvature variance and low jerk.
- **Overly jittery paths:** extremely high jerk variance with low net displacement.
- **Micro-corrections missing:** low micro-movement rate for long sessions.

### B) Path Geometry
- **Straight-line dominance:** very high straightness across most segments.
- **Cornering perfection:** identical turn angles repeated across movements.
- **Teleporting jumps:** large position deltas with zero or near-zero time.

### C) Timing and Cadence
- **Uniform intervals:** inter-event intervals with very low CV.
- **Fixed click cadence:** near-constant click intervals or double-click intervals.
- **Scroll step regularity:** repeated identical scroll deltas.
- **Scroll cadence regularity:** scroll intervals with very low CV.

### D) Gesture Consistency (Touch)
- **Identical swipe lengths:** repeated same swipe length and duration.
- **Pinch symmetry:** identical pinch scale and velocity.
- **Pressure flatline:** touch pressure variance near zero (if supported).

### E) Source and Integrity Flags
- **Untrusted events:** untrusted event rate above threshold.
- **Input source mismatch:** touch-only input on desktop profile or mouse-only on mobile.
- **Sampling anomalies:** unrealistically high sampling rate or perfect periodic sampling.

### F) Velocity Profile & Quantization
- **Uniform velocity profile:** average velocity CV too low across gestures.
- **Flat peak/avg ratio:** peak velocity nearly equals average velocity across gestures.
- **Duration quantization:** most gesture durations land in a single time bin.
- **Path length quantization:** repeated path lengths across gestures.

### G) Overshoot & Corrections
- **Overshoot missing:** long gestures rarely overshoot or correct.

### H) Gesture Rate
- **Gesture rate too high:** gestures per second exceed human-like throughput.

### Rule Catalog (Explicit with Default Thresholds)
Defaults are **initial** and must be tuned per org/traffic mix.

**Threshold Defaults (initial)**
- `MIN_EVENTS = 100`
- `JERK_CV_MIN = 0.05` and `JERK_CV_MAX = 2.0`
- `AVG_VELOCITY_CV_MIN = 0.08`
- `PEAK_AVG_RATIO_MIN = 1.10`
- `CURVATURE_VAR_MIN = 0.0005` (normalized)
- `STRAIGHTNESS_MEAN_MAX = 0.98`
- `ANGLE_REPEAT_RATIO_MAX = 0.60`
- `TELEPORT_SPEED_MAX = 5000` (px/s)
- `INTERVAL_CV_MIN = 0.05`
- `CLICK_INTERVAL_CV_MIN = 0.05`
- `DOUBLE_CLICK_STD_MAX = 15` (ms)
- `SCROLL_DELTA_MODE_RATIO_MAX = 0.80`
- `DURATION_MODE_RATIO_MAX = 0.60`
- `PATH_LENGTH_MODE_RATIO_MAX = 0.60`
- `DURATION_BIN_MS = 16`
- `PATH_LENGTH_BIN_PX = 5`
- `OVERSHOOT_RATE_MIN = 0.10`
- `OVERSHOOT_MIN_RATIO = 0.02`
- `OVERSHOOT_LONG_DISPLACEMENT_MIN = 120` (px)
- `SWIPE_LENGTH_CV_MIN = 0.05`
- `PINCH_SCALE_CV_MIN = 0.03`
- `PRESSURE_VAR_MIN = 0.005`
- `UNTRUSTED_RATE_MAX = 0.02`
- `SAMPLE_RATE_MAX_HZ = 240`
- `PERIODIC_SAMPLING_CV_MAX = 0.02`
- `MICRO_MOVE_RATE_MIN = 0.2` (per second)
- `MOVELESS_CLICK_RATIO_MAX = 0.90`
- `GESTURE_REPEAT_COUNT = 5`
- `GESTURES_PER_SECOND_MAX = 20`

**Rules**
1. **MBOT-01 Overly Smooth Motion**: jerk_cv < `JERK_CV_MIN` AND curvature_var < `CURVATURE_VAR_MIN`.
2. **MBOT-02 Overly Jittery Motion**: jerk_cv > `JERK_CV_MAX` AND path_efficiency < 0.30.
3. **MBOT-03 Missing Micro-Corrections**: micro_move_rate < `MICRO_MOVE_RATE_MIN` with events >= `MIN_EVENTS`.
4. **MBOT-04 Straight-Line Dominance**: path_straightness_mean > `STRAIGHTNESS_MEAN_MAX`.
5. **MBOT-05 Cornering Repetition**: turn_angle_repeat_ratio > `ANGLE_REPEAT_RATIO_MAX`.
6. **MBOT-06 Teleporting Jumps**: max_speed > `TELEPORT_SPEED_MAX` or delta_t < 5 ms with delta > 100 px.
7. **MBOT-07 Uniform Intervals**: move_interval_cv < `INTERVAL_CV_MIN`.
8. **MBOT-08 Fixed Click Cadence**: click_interval_cv < `CLICK_INTERVAL_CV_MIN`.
9. **MBOT-09 Fixed Double-Click Cadence**: double_click_std < `DOUBLE_CLICK_STD_MAX`.
10. **MBOT-10 Scroll Step Regularity**: scroll_delta_mode_ratio > `SCROLL_DELTA_MODE_RATIO_MAX`.
11. **MBOT-11 Scroll Cadence Regularity**: scroll_interval_cv < `INTERVAL_CV_MIN`.
12. **MBOT-12 Identical Swipe Lengths**: swipe_length_cv < `SWIPE_LENGTH_CV_MIN`.
13. **MBOT-13 Pinch Symmetry**: pinch_scale_cv < `PINCH_SCALE_CV_MIN`.
14. **MBOT-14 Pressure Flatline**: touch_pressure_var < `PRESSURE_VAR_MIN` (if pressure supported).
15. **MBOT-15 Untrusted Events**: untrusted_rate > `UNTRUSTED_RATE_MAX`.
16. **MBOT-16 Sampling Too High**: sample_rate_hz > `SAMPLE_RATE_MAX_HZ`.
17. **MBOT-17 Periodic Sampling**: inter_event_cv < `PERIODIC_SAMPLING_CV_MAX`.
18. **MBOT-18 Input Source Mismatch**: desktop profile with touch-only or mobile profile with mouse-only.
19. **MBOT-19 Click-Only Dominance**: click_only_ratio > `MOVELESS_CLICK_RATIO_MAX`.
20. **MBOT-20 Gesture Template Reuse**: identical gesture vectors repeated > `GESTURE_REPEAT_COUNT`.
21. **MBOT-21 Uniform Velocity**: avg_velocity_cv < `AVG_VELOCITY_CV_MIN`.
22. **MBOT-22 Flat Peak/Average Velocity Ratio**: peak_avg_ratio_mean < `PEAK_AVG_RATIO_MIN`.
23. **MBOT-23 Duration Quantization**: duration_mode_ratio > `DURATION_MODE_RATIO_MAX` (bin size `DURATION_BIN_MS`).
24. **MBOT-24 Path Length Quantization**: path_length_mode_ratio > `PATH_LENGTH_MODE_RATIO_MAX` (bin size `PATH_LENGTH_BIN_PX`).
25. **MBOT-25 Overshoot Missing**: overshoot_rate < `OVERSHOOT_RATE_MIN` on gestures with displacement >= `OVERSHOOT_LONG_DISPLACEMENT_MIN` and overshoot >= `OVERSHOOT_MIN_RATIO`.
26. **MBOT-26 Gesture Rate Too High**: gestures_per_second > `GESTURES_PER_SECOND_MAX`.

---

## Scoring Model

### Rule Group Weights (initial)
- **Smoothness/jitter:** 0.25
- **Path geometry:** 0.20
- **Timing/cadence:** 0.25
- **Gesture consistency:** 0.15
- **Integrity/source:** 0.15

### Score Calculation
```text
score_raw = w_s*smoothness + w_g*geometry + w_t*timing + w_c*gesture + w_i*integrity
bot_score = 100 * sigmoid((score_raw - threshold) / scale)
```

### Confidence
- High confidence if event count >= min and motion coverage is sufficient.
- Reduce confidence if only click events present (no movement).

---

## Data Model
```
Table: mouse_bot_scores
- id (int, pk)
- org_id (int)
- workspace_id (int)
- user_id (int | null)
- session_id (str)
- score (float)
- confidence (float)
- rule_flags_json (json)
- components_json (json)
- created_at (ts)
```

---

## API
```
POST /v1/bot-detection/mouse
- Input: { session_id, session_pulse?, org_id, workspace_id, user_id? }
- Output: { score, confidence, status, rule_flags, components }
```

---

## Edge Cases
- **Click-only sessions:** score computed but reduced confidence.
- **Touch-only sessions:** rely on gesture rules and pressure where available.
- **Accessibility tools:** avoid penalizing slow movement; prefer integrity rules.

---

## Test Cases

### Unit Tests
- [ ] Low jerk variance triggers smoothness rule.
- [ ] Straightness dominance triggers geometry rule.
- [ ] Uniform click interval triggers cadence rule.
- [ ] Repeated swipe length triggers gesture rule.
- [ ] Duration quantization triggers timing rule.
- [ ] Overshoot missing triggers geometry rule.

### Integration Tests
- [ ] mouse telemetry -> bot score pipeline.
- [ ] Missing movement reduces confidence.

---

## Monitoring & Observability

- Rule trigger rates by category
- Score distribution by org/workspace
- False positive rate from downstream feedback

---

## References

- `features/mouse-vectorization-and-scoring.md`
- `backend/api/features/_25_mouse_alpha/_01_schemas.py`
