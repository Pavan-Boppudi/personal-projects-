# Keyboard Bot Detection Signals and Scoring

**Status:** Draft
**Priority:** Critical
**Owner:** kbio Engineering Team
**Created:** 2026-02-01
**Last Updated:** 2026-02-01

---

## Overview

### Summary
Rule-based keyboard bot detection that flags non-human timing patterns (overly consistent or overly erratic), automation artifacts, and timing integrity issues. Outputs a keyboard bot score with explainable rule flags.

### Problem Statement
Bots can mimic typing speed but often fail to reproduce human variability, micro-pauses, and biomechanical constraints. We need deterministic signals that detect non-human keyboard behavior without collecting content.

### Goals
- Detect overly consistent or overly erratic typing patterns.
- Detect automation artifacts (repeat/untrusted events, timing manipulation).
- Produce a keyboard bot risk score (0-100) with rule explanations.
- Run in realtime and be privacy-safe.

### Non-Goals
- Client-side detection or blocking.
- Content reconstruction or key identity storage.
- Model training (handled separately).

---

## User Stories

### Primary User Story
**As a** security engineer,
**I want** keyboard-specific bot signals,
**So that** I can detect scripted typing and ATO bots.

### Additional User Stories
1. **As a** fraud analyst,
   **I want** rule-level explanations,
   **So that** I can tune thresholds and reduce false positives.

---

## Functional Requirements

### Core Functionality
1. **Ingest** keyboard telemetry from batches or keyboard alpha storage.
2. **Clean and normalize** timings before any rule evaluation.
3. **Compute** keyboard bot signals (variance, periodicity, biomechanics, errors).
4. **Evaluate** deterministic rules and produce flags.
5. **Compute** a keyboard bot score with confidence.
6. **Persist** scores and rule flags.

### Acceptance Criteria
- [ ] Data cleaning runs before rule evaluation.
- [ ] Rules detect both overly consistent and overly inconsistent patterns.
- [ ] Output includes rule flags + component scores.
- [ ] Score is normalized 0-100.

---

## Signal Groups and Rules

### A) Consistency and Variability
Detect inhuman regularity or chaos.
- **Low variability:** dwell/flight CV below configurable minimum.
- **High variability:** dwell/flight CV above configurable maximum.
- **Low entropy:** binned entropy of dwell/flight too low.
- **High entropy:** entropy too high with no stable rhythm.
- **Inter-key jitter:** RMSSD too low (machine-like) or too high (random).
- **Near-zero dwell ratio:** too many keydowns with almost no hold time.

### B) Periodicity and Rhythm Artifacts
Detect mechanical periodic typing.
- **FFT spikes:** strong periodic peaks in inter-key intervals.
- **Repeated patterns:** identical digraph/flight timings repeated beyond threshold.
- **Fixed cadence:** minimal variance across segments (early/middle/late thirds).
- **Quantized timing grid:** intervals snapped to timer grids (e.g., 10 ms / 16.7 ms).

### C) Biomechanical Plausibility
Detect violations of human hand biomechanics.
- **Same-finger penalty absence:** no timing penalty for same-finger transitions.
- **Alternation extremes:** near-100% hand alternation or near-0% alternation.
- **Zone imbalance:** unrealistic zone frequencies (e.g., all in one zone).

### D) Error and Correction Patterns
Humans make corrections; bots often do not or do too perfectly.
- **Zero correction:** backspace/delete rates near 0 for long sessions.
- **Perfect correction cadence:** identical correction intervals across session.
- **Burst corrections mismatch:** correction clusters too uniform.

### E) Timing Integrity and Source Flags
Detect automation signals and manipulated timing.
- **Untrusted events:** untrusted flag rate above threshold.
- **Repeat rate anomalies:** high repeat rate with low variation.
- **Clock drift inconsistency:** disagreement between performance.now and event.timeStamp.
- **Keyup missing:** high missing keyup ratio.
- **Overlap extremes:** keydown occurs before previous keyup too often.
- **Inverted keyups:** keyup timestamps precede keydown.

### F) Session Dynamics
- **No micro-pauses:** near-zero pauses >= 500 ms despite long session.
- **Overlong holds:** excessive dwell times after capping indicates unnatural behavior.
- **Session consistency extremes:** consistency index too high or too low.

### Rule Catalog (Explicit, >= 15)
Each rule produces a boolean flag plus a normalized rule score (0-1) before weighting.

1. **KBOT-01 Low Dwell CV**: `dwell_cv < CV_MIN` for sessions with >= min_events.
2. **KBOT-02 High Dwell CV**: `dwell_cv > CV_MAX` for sessions with >= min_events.
3. **KBOT-03 Low Flight CV**: `flight_cv < CV_MIN` for sessions with >= min_events.
4. **KBOT-04 High Flight CV**: `flight_cv > CV_MAX` for sessions with >= min_events.
5. **KBOT-05 Low Dwell Entropy**: `dwell_entropy < ENTROPY_MIN`.
6. **KBOT-06 High Dwell Entropy**: `dwell_entropy > ENTROPY_MAX`.
7. **KBOT-07 FFT Periodicity**: FFT peak ratio `> FFT_PEAK_RATIO` in inter-key intervals.
8. **KBOT-08 Repeated Digraph Timing**: identical digraph timing repeats `> REPEAT_COUNT`.
9. **KBOT-09 Fixed Cadence**: segment_dwell_cv or segment_flight_cv `< SEGMENT_CV_MIN`.
10. **KBOT-10 Same-Finger Penalty Missing**: same-finger transitions show no timing penalty.
11. **KBOT-11 Alternation Extreme**: alternation_rate `< ALT_MIN` or `> ALT_MAX`.
12. **KBOT-12 Zone Imbalance**: max zone frequency `> ZONE_MAX_FREQ`.
13. **KBOT-13 Zero Corrections**: backspace_rate + delete_rate `< CORRECTION_MIN`.
14. **KBOT-14 Perfect Correction Cadence**: correction interval CV `< CORRECTION_CV_MIN`.
15. **KBOT-15 Untrusted Event Rate**: untrusted_rate `> UNTRUSTED_MAX`.
16. **KBOT-16 Repeat Rate Anomaly**: repeat_rate `> REPEAT_MAX` and low timing variance.
17. **KBOT-17 Clock Drift Inconsistency**: high disagreement between time sources.
18. **KBOT-18 Missing Keyup Ratio**: missing_keyup_ratio `> KEYUP_MISSING_MAX`.
19. **KBOT-19 No Micro-Pauses**: pause_count_500ms `== 0` with long sessions.
20. **KBOT-20 Session Consistency Extreme**: consistency_index `< CONSIST_MIN` or `> CONSIST_MAX`.
21. **KBOT-21 Inter-key Jitter Low**: interkey_jitter_ratio `< JITTER_RATIO_MIN`.
22. **KBOT-22 Inter-key Jitter High**: interkey_jitter_ratio `> JITTER_RATIO_MAX`.
23. **KBOT-23 Overlong Holds**: overlong_hold_ratio `> OVERLONG_HOLD_RATIO_MAX`.
24. **KBOT-24 Quantized Timing Grid**: quantized_ratio `> QUANTIZATION_RATIO_MAX` (snapped to 10/16.7 ms grid).
25. **KBOT-25 Near-Zero Dwell Ratio**: min_dwell_ratio `> MIN_DWELL_RATIO_MAX` with dwell <= `MIN_DWELL_MS`.
26. **KBOT-26 Overlap Ratio Extreme**: overlap_ratio `> OVERLAP_RATIO_MAX`.
27. **KBOT-27 Inverted Keyup Timing**: negative_dwell_ratio `> NEGATIVE_DWELL_RATIO_MAX`.

### Threshold Defaults (initial)
Defaults are initial and should be tuned per org/traffic mix.

- `MIN_EVENTS = 20`
- `MAX_DURATION_MS = 5000`
- `MIN_DWELL_MS = 8`
- `MIN_DWELL_RATIO_MAX = 0.30`
- `CV_MIN = 0.12` and `CV_MAX = 1.6`
- `ENTROPY_MIN = 0.25` and `ENTROPY_MAX = 0.95`
- `JITTER_RATIO_MIN = 0.05` and `JITTER_RATIO_MAX = 1.5`
- `FFT_PEAK_RATIO = 0.35`
- `REPEAT_COUNT = 6`
- `SEGMENT_CV_MIN = 0.12`
- `SAME_FINGER_PENALTY_MIN = 0.05`
- `ALT_MIN = 0.12` and `ALT_MAX = 0.9`
- `ZONE_MAX_FREQ = 0.55`
- `CORRECTION_MIN = 0.01`
- `CORRECTION_CV_MIN = 0.12`
- `UNTRUSTED_MAX = 0.05`
- `REPEAT_MAX = 0.2`
- `KEYUP_MISSING_MAX = 0.2`
- `PAUSE_THRESHOLD_MS = 500`
- `CLOCK_DRIFT_STD_MAX = 50`
- `OVERLONG_HOLD_RATIO_MAX = 0.12`
- `OVERLAP_RATIO_MAX = 0.6`
- `NEGATIVE_DWELL_RATIO_MAX = 0.05`
- `QUANTIZATION_RATIO_MAX = 0.65`
- `QUANTIZATION_TOLERANCE_MS = 1.0`
- `CONSIST_MIN = 0.2` and `CONSIST_MAX = 0.9`

---

## Scoring Model

### Rule Group Weights (initial)
- **Consistency/variability:** 0.25
- **Periodicity:** 0.20
- **Biomechanics:** 0.20
- **Errors/corrections:** 0.15
- **Timing integrity:** 0.20

### Score Calculation
```text
score_raw = w_c*consistency + w_p*periodicity + w_b*biomechanics + w_e*errors + w_t*timing
bot_score = 100 * sigmoid((score_raw - threshold) / scale)
```

### Confidence
- High confidence if session has >= min events and low missing keyup ratio.
- Reduce confidence if IME composition dominates or missing signals are high.

---

## Data Model
```
Table: keyboard_bot_scores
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
POST /v1/bot-detection/keyboard
- Input: { session_id, session_pulse?, org_id, workspace_id, user_id? }
- Output: { score, confidence, status, rule_flags, components }
```

---

## Edge Cases
- **IME-heavy input:** reduce reliance on dwell/flight metrics.
- **Short sessions:** return low-confidence or insufficient_data.
- **Accessibility tools:** treat atypical speed as valid; rely on timing integrity and untrusted flags.

---

## Test Cases

### Unit Tests
- [ ] Low CV triggers consistency rule.
- [ ] High CV triggers inconsistency rule.
- [ ] FFT periodicity triggers periodicity rule.
- [ ] Untrusted rate triggers timing integrity rule.

### Integration Tests
- [ ] keyboard telemetry -> bot score pipeline.
- [ ] Missing keyup events reduce confidence.

---

## Monitoring & Observability

- Rule trigger rates by category
- Score distribution by org/workspace
- False positive rate from downstream feedback

---

## References

- `features/keyboard-vectorization-and-scoring.md`
- `backend/api/features/_24_keyboard_alpha/_01_schemas.py`
