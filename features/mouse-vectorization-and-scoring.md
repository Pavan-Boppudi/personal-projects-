# Mouse Behavioral Biometrics: Backend Vectorization and Scoring

**Status:** Draft
**Priority:** Critical
**Owner:** kbio Engineering Team
**Created:** 2026-02-01
**Last Updated:** 2026-02-01

---

## Overview

### Summary
Backend pipeline that cleans and normalizes mouse/touch telemetry, produces a 256-dim behavioral vector, stores vectors in SQL (backup) and Qdrant (fast search), builds temporal profiles, and returns similarity scores for behavioral anomaly detection.

### Problem Statement
Mouse/touch telemetry is noisy (device variance, frame rate, platform differences) and contains outliers. We need a deterministic, privacy-safe, low-latency backend that converts raw events into stable vectors, maintains temporal profiles, and produces high-accuracy similarity scores.

### Goals
- Clean and normalize mouse/touch timing and kinematics before feature extraction.
- Extract consistent, privacy-safe feature sets from raw events.
- Generate 256-dim embeddings with near-millisecond vectorization latency.
- Maintain temporal profiles (global, weekday/weekend, time-of-day, rolling 7d/30d).
- Store vectors in SQLite/Postgres (backup) and Qdrant (fast search).
- Compute composite similarity scores with explainable components.

### Non-Goals
- Client-side processing or ML inference.
- Capturing UI content or DOM text.
- Training pipeline for mouse models (separate ML workflow).

---

## User Stories

### Primary User Story
**As a** security engineer,
**I want** a low-latency mouse behavioral similarity score,
**So that** I can detect bots and account takeovers during sensitive actions.

### Additional User Stories
1. **As a** data scientist,
   **I want** a stable, well-defined embedding vector,
   **So that** the model is robust across devices and updates.

2. **As a** backend engineer,
   **I want** SQL-backed vector storage,
   **So that** audits and model backfills are reliable.

---

## Functional Requirements

### Core Functionality
1. **Ingest mouse/touch telemetry** from telemetry batches or mouse alpha storage.
2. **Clean and normalize** timing and kinematics before feature extraction.
3. **Derive features** (movement, clicks, scrolls, gestures) from cleaned sequences.
4. **Normalize features** via robust scaling with versioned parameters.
5. **Generate 256-dim embeddings** via low-latency inference.
6. **Persist vectors** to SQLite/Postgres and upsert to Qdrant.
7. **Maintain profile vectors** per user for temporal segments.
8. **Compute similarity scores** from multiple profile distances.

### User Flow
1. SDK sends telemetry batch.
2. Backend stores batch and triggers mouse vectorization.
3. Pipeline cleans events and extracts features.
4. Embedding model produces 256-dim vector.
5. Vector is stored in SQL and Qdrant.
6. Temporal profiles are updated.
7. Distances are computed and scored.

### Acceptance Criteria
- [ ] Cleaning always runs before feature extraction or vectorization.
- [ ] Movement/click/scroll intervals > 5000 ms are capped at 5000 ms.
- [ ] Negative durations are flagged and excluded from timing features.
- [ ] Embedding vector is exactly 256 dimensions.
- [ ] Vectorization P50 latency <= 2 ms, P95 <= 10 ms for 500 events.
- [ ] Qdrant similarity query P95 latency <= 15 ms.
- [ ] Vectors are stored in SQL and Qdrant for every session.
- [ ] Composite score includes component distances and a final 0-100 score.

---

## Technical Implementation

### Architecture Overview
- **Ingestion:** telemetry batches or mouse alpha payloads stored and queued.
- **Preprocessing:** cleaning, segmentation, and feature extraction.
- **Embedding:** low-latency embedding produces fixed-size 128/256-dim vectors.
- **Vector Store:** SQL backup + Qdrant for fast similarity.
- **Scoring:** distances to multiple profiles are combined.

### Low-Latency Embedding (Fast Projection Encoder)
- Build a compact feature vector from gesture aggregates (timing, velocity, geometry).
- Apply a fixed, seeded projection (hash-based linear transform) into 128/256 dims.
- L2 normalize the output to stabilize cosine distance.
- Deterministic across releases with fixed seed + feature ordering.

### Data Cleaning and Normalization (First Stage)
- **Ordering:** clean -> feature extraction -> embedding -> storage -> scoring.
- **Outlier capping:** movement/click/scroll intervals capped at 5000 ms.
- **Speed/accel caps:** cap speed/accel at P99 or fixed maxima (configurable).
- **Negative durations:** set to 0 and excluded from timing stats.
- **Missing positions:** drop segments with missing coordinates.
- **Segmentation:** gaps >= 30 seconds split into sub-sessions.
- **Robust scaling:** median/IQR scaling by feature_version.

### Mouse Embedding Dimensions (256D)
- dim_001: speed_mean (mean of cursor speed (px/s))
- dim_002: speed_median (median of cursor speed (px/s))
- dim_003: speed_std (standard deviation of cursor speed (px/s))
- dim_004: speed_cv (coefficient of variation of cursor speed (px/s))
- dim_005: speed_p10 (10th percentile of cursor speed (px/s))
- dim_006: speed_p25 (25th percentile of cursor speed (px/s))
- dim_007: speed_p75 (75th percentile of cursor speed (px/s))
- dim_008: speed_p90 (90th percentile of cursor speed (px/s))
- dim_009: speed_min (minimum of cursor speed (px/s))
- dim_010: speed_max (maximum of cursor speed (px/s))
- dim_011: speed_iqr (interquartile range of cursor speed (px/s))
- dim_012: speed_entropy (binned entropy of cursor speed (px/s))
- dim_013: accel_mean (mean of cursor acceleration (px/s^2))
- dim_014: accel_median (median of cursor acceleration (px/s^2))
- dim_015: accel_std (standard deviation of cursor acceleration (px/s^2))
- dim_016: accel_cv (coefficient of variation of cursor acceleration (px/s^2))
- dim_017: accel_p10 (10th percentile of cursor acceleration (px/s^2))
- dim_018: accel_p25 (25th percentile of cursor acceleration (px/s^2))
- dim_019: accel_p75 (75th percentile of cursor acceleration (px/s^2))
- dim_020: accel_p90 (90th percentile of cursor acceleration (px/s^2))
- dim_021: accel_min (minimum of cursor acceleration (px/s^2))
- dim_022: accel_max (maximum of cursor acceleration (px/s^2))
- dim_023: accel_iqr (interquartile range of cursor acceleration (px/s^2))
- dim_024: accel_entropy (binned entropy of cursor acceleration (px/s^2))
- dim_025: jerk_mean (mean of cursor jerk (px/s^3))
- dim_026: jerk_median (median of cursor jerk (px/s^3))
- dim_027: jerk_std (standard deviation of cursor jerk (px/s^3))
- dim_028: jerk_cv (coefficient of variation of cursor jerk (px/s^3))
- dim_029: jerk_p10 (10th percentile of cursor jerk (px/s^3))
- dim_030: jerk_p25 (25th percentile of cursor jerk (px/s^3))
- dim_031: jerk_p75 (75th percentile of cursor jerk (px/s^3))
- dim_032: jerk_p90 (90th percentile of cursor jerk (px/s^3))
- dim_033: jerk_min (minimum of cursor jerk (px/s^3))
- dim_034: jerk_max (maximum of cursor jerk (px/s^3))
- dim_035: jerk_iqr (interquartile range of cursor jerk (px/s^3))
- dim_036: jerk_entropy (binned entropy of cursor jerk (px/s^3))
- dim_037: ang_vel_mean (mean of angular velocity (rad/s))
- dim_038: ang_vel_median (median of angular velocity (rad/s))
- dim_039: ang_vel_std (standard deviation of angular velocity (rad/s))
- dim_040: ang_vel_cv (coefficient of variation of angular velocity (rad/s))
- dim_041: ang_vel_p10 (10th percentile of angular velocity (rad/s))
- dim_042: ang_vel_p25 (25th percentile of angular velocity (rad/s))
- dim_043: ang_vel_p75 (75th percentile of angular velocity (rad/s))
- dim_044: ang_vel_p90 (90th percentile of angular velocity (rad/s))
- dim_045: ang_vel_min (minimum of angular velocity (rad/s))
- dim_046: ang_vel_max (maximum of angular velocity (rad/s))
- dim_047: ang_vel_iqr (interquartile range of angular velocity (rad/s))
- dim_048: ang_vel_entropy (binned entropy of angular velocity (rad/s))
- dim_049: curvature_mean (mean of path curvature)
- dim_050: curvature_median (median of path curvature)
- dim_051: curvature_std (standard deviation of path curvature)
- dim_052: curvature_cv (coefficient of variation of path curvature)
- dim_053: curvature_p10 (10th percentile of path curvature)
- dim_054: curvature_p25 (25th percentile of path curvature)
- dim_055: curvature_p75 (75th percentile of path curvature)
- dim_056: curvature_p90 (90th percentile of path curvature)
- dim_057: curvature_min (minimum of path curvature)
- dim_058: curvature_max (maximum of path curvature)
- dim_059: curvature_iqr (interquartile range of path curvature)
- dim_060: curvature_entropy (binned entropy of path curvature)
- dim_061: angle_delta_mean (mean of angle change between segments (rad))
- dim_062: angle_delta_median (median of angle change between segments (rad))
- dim_063: angle_delta_std (standard deviation of angle change between segments (rad))
- dim_064: angle_delta_cv (coefficient of variation of angle change between segments (rad))
- dim_065: angle_delta_p10 (10th percentile of angle change between segments (rad))
- dim_066: angle_delta_p25 (25th percentile of angle change between segments (rad))
- dim_067: angle_delta_p75 (75th percentile of angle change between segments (rad))
- dim_068: angle_delta_p90 (90th percentile of angle change between segments (rad))
- dim_069: angle_delta_min (minimum of angle change between segments (rad))
- dim_070: angle_delta_max (maximum of angle change between segments (rad))
- dim_071: angle_delta_iqr (interquartile range of angle change between segments (rad))
- dim_072: angle_delta_entropy (binned entropy of angle change between segments (rad))
- dim_073: move_len_mean (mean of movement length (px))
- dim_074: move_len_median (median of movement length (px))
- dim_075: move_len_std (standard deviation of movement length (px))
- dim_076: move_len_p10 (10th percentile of movement length (px))
- dim_077: move_len_p90 (90th percentile of movement length (px))
- dim_078: move_len_min (minimum of movement length (px))
- dim_079: move_len_max (maximum of movement length (px))
- dim_080: move_len_entropy (binned entropy of movement length (px))
- dim_081: move_duration_mean (mean of movement duration (ms))
- dim_082: move_duration_median (median of movement duration (ms))
- dim_083: move_duration_std (standard deviation of movement duration (ms))
- dim_084: move_duration_p10 (10th percentile of movement duration (ms))
- dim_085: move_duration_p90 (90th percentile of movement duration (ms))
- dim_086: move_duration_min (minimum of movement duration (ms))
- dim_087: move_duration_max (maximum of movement duration (ms))
- dim_088: move_duration_entropy (binned entropy of movement duration (ms))
- dim_089: move_interval_mean (mean of interval between moves (ms))
- dim_090: move_interval_median (median of interval between moves (ms))
- dim_091: move_interval_std (standard deviation of interval between moves (ms))
- dim_092: move_interval_p10 (10th percentile of interval between moves (ms))
- dim_093: move_interval_p90 (90th percentile of interval between moves (ms))
- dim_094: move_interval_min (minimum of interval between moves (ms))
- dim_095: move_interval_max (maximum of interval between moves (ms))
- dim_096: move_interval_entropy (binned entropy of interval between moves (ms))
- dim_097: path_straightness_mean (mean of path straightness (direct/actual))
- dim_098: path_straightness_median (median of path straightness (direct/actual))
- dim_099: path_straightness_std (standard deviation of path straightness (direct/actual))
- dim_100: path_straightness_p10 (10th percentile of path straightness (direct/actual))
- dim_101: path_straightness_p90 (90th percentile of path straightness (direct/actual))
- dim_102: path_straightness_min (minimum of path straightness (direct/actual))
- dim_103: path_straightness_max (maximum of path straightness (direct/actual))
- dim_104: path_straightness_entropy (binned entropy of path straightness (direct/actual))
- dim_105: path_efficiency_mean (mean of path efficiency)
- dim_106: path_efficiency_median (median of path efficiency)
- dim_107: path_efficiency_std (standard deviation of path efficiency)
- dim_108: path_efficiency_p10 (10th percentile of path efficiency)
- dim_109: path_efficiency_p90 (90th percentile of path efficiency)
- dim_110: path_efficiency_min (minimum of path efficiency)
- dim_111: path_efficiency_max (maximum of path efficiency)
- dim_112: path_efficiency_entropy (binned entropy of path efficiency)
- dim_113: path_deviation_mean (mean of path deviation from line (px))
- dim_114: path_deviation_median (median of path deviation from line (px))
- dim_115: path_deviation_std (standard deviation of path deviation from line (px))
- dim_116: path_deviation_p10 (10th percentile of path deviation from line (px))
- dim_117: path_deviation_p90 (90th percentile of path deviation from line (px))
- dim_118: path_deviation_min (minimum of path deviation from line (px))
- dim_119: path_deviation_max (maximum of path deviation from line (px))
- dim_120: path_deviation_entropy (binned entropy of path deviation from line (px))
- dim_121: click_dwell_mean (mean of mouse down-up dwell (ms))
- dim_122: click_dwell_median (median of mouse down-up dwell (ms))
- dim_123: click_dwell_std (standard deviation of mouse down-up dwell (ms))
- dim_124: click_dwell_p10 (10th percentile of mouse down-up dwell (ms))
- dim_125: click_dwell_p90 (90th percentile of mouse down-up dwell (ms))
- dim_126: click_dwell_max (maximum of mouse down-up dwell (ms))
- dim_127: click_interval_mean (mean of interval between clicks (ms))
- dim_128: click_interval_median (median of interval between clicks (ms))
- dim_129: click_interval_std (standard deviation of interval between clicks (ms))
- dim_130: click_interval_p10 (10th percentile of interval between clicks (ms))
- dim_131: click_interval_p90 (90th percentile of interval between clicks (ms))
- dim_132: click_interval_max (maximum of interval between clicks (ms))
- dim_133: double_click_interval_mean (mean of double-click interval (ms))
- dim_134: double_click_interval_median (median of double-click interval (ms))
- dim_135: double_click_interval_std (standard deviation of double-click interval (ms))
- dim_136: double_click_interval_p10 (10th percentile of double-click interval (ms))
- dim_137: double_click_interval_p90 (90th percentile of double-click interval (ms))
- dim_138: double_click_interval_max (maximum of double-click interval (ms))
- dim_139: drag_duration_mean (mean of drag duration (ms))
- dim_140: drag_duration_median (median of drag duration (ms))
- dim_141: drag_duration_std (standard deviation of drag duration (ms))
- dim_142: drag_duration_p10 (10th percentile of drag duration (ms))
- dim_143: drag_duration_p90 (90th percentile of drag duration (ms))
- dim_144: drag_duration_max (maximum of drag duration (ms))
- dim_145: drag_distance_mean (mean of drag distance (px))
- dim_146: drag_distance_median (median of drag distance (px))
- dim_147: drag_distance_std (standard deviation of drag distance (px))
- dim_148: drag_distance_p10 (10th percentile of drag distance (px))
- dim_149: drag_distance_p90 (90th percentile of drag distance (px))
- dim_150: drag_distance_max (maximum of drag distance (px))
- dim_151: drag_speed_mean (mean of drag speed (px/s))
- dim_152: drag_speed_median (median of drag speed (px/s))
- dim_153: drag_speed_std (standard deviation of drag speed (px/s))
- dim_154: drag_speed_p10 (10th percentile of drag speed (px/s))
- dim_155: drag_speed_p90 (90th percentile of drag speed (px/s))
- dim_156: drag_speed_max (maximum of drag speed (px/s))
- dim_157: scroll_delta_mean (mean of scroll delta (px))
- dim_158: scroll_delta_median (median of scroll delta (px))
- dim_159: scroll_delta_std (standard deviation of scroll delta (px))
- dim_160: scroll_delta_p10 (10th percentile of scroll delta (px))
- dim_161: scroll_delta_p90 (90th percentile of scroll delta (px))
- dim_162: scroll_delta_max (maximum of scroll delta (px))
- dim_163: scroll_speed_mean (mean of scroll speed (px/s))
- dim_164: scroll_speed_median (median of scroll speed (px/s))
- dim_165: scroll_speed_std (standard deviation of scroll speed (px/s))
- dim_166: scroll_speed_p10 (10th percentile of scroll speed (px/s))
- dim_167: scroll_speed_p90 (90th percentile of scroll speed (px/s))
- dim_168: scroll_speed_max (maximum of scroll speed (px/s))
- dim_169: scroll_interval_mean (mean of interval between scrolls (ms))
- dim_170: scroll_interval_median (median of interval between scrolls (ms))
- dim_171: scroll_interval_std (standard deviation of interval between scrolls (ms))
- dim_172: scroll_interval_p10 (10th percentile of interval between scrolls (ms))
- dim_173: scroll_interval_p90 (90th percentile of interval between scrolls (ms))
- dim_174: scroll_interval_max (maximum of interval between scrolls (ms))
- dim_175: scroll_burst_len_mean (mean of scroll burst length (#events))
- dim_176: scroll_burst_len_median (median of scroll burst length (#events))
- dim_177: scroll_burst_len_std (standard deviation of scroll burst length (#events))
- dim_178: scroll_burst_len_p10 (10th percentile of scroll burst length (#events))
- dim_179: scroll_burst_len_p90 (90th percentile of scroll burst length (#events))
- dim_180: scroll_burst_len_max (maximum of scroll burst length (#events))
- dim_181: pause_count_500ms (count of pauses >= 500 ms)
- dim_182: pause_count_1000ms (count of pauses >= 1000 ms)
- dim_183: pause_mean_ms (mean pause duration)
- dim_184: pause_p90_ms (90th percentile pause duration)
- dim_185: longest_pause_ms (longest pause duration)
- dim_186: burst_mean_len (mean burst length (#events between pauses))
- dim_187: burst_p90_len (90th percentile burst length)
- dim_188: burst_rate_per_min (bursts per minute)
- dim_189: idle_fraction (fraction of session time idle)
- dim_190: active_fraction (fraction of session time active)
- dim_191: grid_01_freq (fraction of events in grid cell 1)
- dim_192: grid_02_freq (fraction of events in grid cell 2)
- dim_193: grid_03_freq (fraction of events in grid cell 3)
- dim_194: grid_04_freq (fraction of events in grid cell 4)
- dim_195: grid_05_freq (fraction of events in grid cell 5)
- dim_196: grid_06_freq (fraction of events in grid cell 6)
- dim_197: grid_07_freq (fraction of events in grid cell 7)
- dim_198: grid_08_freq (fraction of events in grid cell 8)
- dim_199: grid_09_freq (fraction of events in grid cell 9)
- dim_200: grid_10_freq (fraction of events in grid cell 10)
- dim_201: grid_11_freq (fraction of events in grid cell 11)
- dim_202: grid_12_freq (fraction of events in grid cell 12)
- dim_203: grid_13_freq (fraction of events in grid cell 13)
- dim_204: grid_14_freq (fraction of events in grid cell 14)
- dim_205: grid_15_freq (fraction of events in grid cell 15)
- dim_206: grid_16_freq (fraction of events in grid cell 16)
- dim_207: horizontal_ratio (fraction of movement in horizontal axis)
- dim_208: vertical_ratio (fraction of movement in vertical axis)
- dim_209: diagonal_ratio (fraction of diagonal movement)
- dim_210: left_ratio (fraction of movement to left)
- dim_211: right_ratio (fraction of movement to right)
- dim_212: up_ratio (fraction of movement upward)
- dim_213: down_ratio (fraction of movement downward)
- dim_214: x_speed_ratio (mean speed X / total speed)
- dim_215: y_speed_ratio (mean speed Y / total speed)
- dim_216: corner_hit_rate (rate of events near screen corners)
- dim_217: tremor_mean (mean micro-movement amplitude)
- dim_218: tremor_std (std dev of micro-movement amplitude)
- dim_219: tremor_p90 (90th percentile micro-movement amplitude)
- dim_220: tremor_energy (energy of micro-movement)
- dim_221: tremor_freq_peak (peak tremor frequency)
- dim_222: tremor_freq_entropy (entropy of tremor frequency)
- dim_223: micro_move_rate (micro-movements per second)
- dim_224: micro_move_mean_len (mean length of micro-movements)
- dim_225: gesture_count_rate (gestures per minute)
- dim_226: swipe_speed_mean (mean swipe speed)
- dim_227: swipe_length_mean (mean swipe length)
- dim_228: pinch_count_rate (pinches per minute)
- dim_229: pinch_scale_mean (mean pinch scale)
- dim_230: touch_pressure_mean (mean touch pressure)
- dim_231: touch_pressure_std (std dev touch pressure)
- dim_232: touch_contact_area_mean (mean touch contact area)
- dim_233: hour_sin (sin(local hour * 2pi/24))
- dim_234: hour_cos (cos(local hour * 2pi/24))
- dim_235: dow_sin (sin(local day-of-week * 2pi/7))
- dim_236: dow_cos (cos(local day-of-week * 2pi/7))
- dim_237: is_weekend (1 if local day is weekend else 0)
- dim_238: session_duration_ms (total session duration in ms)
- dim_239: event_count (number of mouse/touch events)
- dim_240: event_density_per_min (events per minute)
- dim_241: missing_signal_ratio (missing signals / total signals)
- dim_242: sample_rate_hz (effective sampling rate (Hz))
- dim_243: input_source_mouse_rate (fraction of mouse source events)
- dim_244: input_source_touch_rate (fraction of touch source events)
- dim_245: untrusted_event_rate (fraction of untrusted events)
- dim_246: accel_profile_entropy (entropy of acceleration profile)
- dim_247: movement_consistency_index (1 - normalized variance across thirds)
- dim_248: gesture_consistency_index (1 - normalized variance across thirds)
- dim_249: left_click_rate (left clicks / total clicks)
- dim_250: right_click_rate (right clicks / total clicks)
- dim_251: middle_click_rate (middle clicks / total clicks)
- dim_252: aux_click_rate (aux clicks / total clicks)
- dim_253: back_button_rate (back button clicks / total clicks)
- dim_254: forward_button_rate (forward button clicks / total clicks)
- dim_255: double_click_rate (double clicks / total clicks)
- dim_256: drag_rate (drags / total interactions)

### Temporal Profiles
- **Profiles:** global, weekday, weekend, morning, afternoon, evening, night.
- **Rolling baselines:** 7d and 30d profiles via sample-weighted averaging.
- **Consistency:** drift slope and stability index per profile.

### Scoring and Anomaly Interpretation
- **Distance metric:** cosine distance (1 - cosine similarity).
- **Distances computed:** global, day-type, time-of-day, 7d, 30d.
- **Composite score:**
```text
score_raw = w_g*d_global + w_d*d_day + w_t*d_time + w_7*d_7d + w_30*d_30d
anomaly_score = 100 * sigmoid((score_raw - threshold) / scale)
```
- **Interpretation:** higher distance and higher anomaly_score indicate stronger behavioral anomaly.

### Components Affected
- **backend/api/features/_25_mouse_alpha:** ingestion source for mouse telemetry.
- **backend/api/features/_26_telemetry_batches:** batch source for mixed telemetry.
- **backend/api/core:** add mouse vectorization, scoring, and Qdrant client modules.

### Data Model Changes
```
Table: mouse_features
- id (int, pk)
- org_id (int)
- workspace_id (int)
- user_id (int)
- session_id (str)
- batch_id (int)
- feature_version (str)
- features_json (json)
- created_at (ts)

Table: mouse_vectors
- id (int, pk)
- org_id (int)
- workspace_id (int)
- user_id (int)
- session_id (str)
- profile_scope (enum: global|day_type|time_of_day)
- day_type (enum: weekday|weekend|null)
- time_bucket (enum: morning|afternoon|evening|night|null)
- model_version (str)
- feature_version (str)
- vector_dim (int)
- vector (blob/json)
- qdrant_id (str)
- sample_count (int)
- created_at (ts)

Table: mouse_vector_profiles
- id (int, pk)
- org_id (int)
- workspace_id (int)
- user_id (int | null)
- profile_scope (enum: global|day_type|time_of_day)
- day_type (enum: weekday|weekend|null)
- time_bucket (enum: morning|afternoon|evening|night|null)
- model_version (str)
- feature_version (str)
- vector_dim (int)
- vector (blob/json)
- sample_count (int)
- created_at (ts)

Table: mouse_vector_clusters
- id (int, pk)
- org_id (int)
- workspace_id (int)
- user_id (int | null)
- cluster_index (int)
- profile_scope (enum: global|day_type|time_of_day)
- day_type (enum: weekday|weekend|null)
- time_bucket (enum: morning|afternoon|evening|night|null)
- model_version (str)
- feature_version (str)
- vector_dim (int)
- centroid (blob/json)
- sample_count (int)
- distance_sum (float)
- distance_avg (float)
- active (bool)
- created_at (ts)

Table: mouse_vector_cluster_assignments
- id (int, pk)
- vector_id (int)
- cluster_id (int)
- distance (float)
- created_at (ts)

Table: mouse_scores
- id (int, pk)
- org_id (int)
- workspace_id (int)
- user_id (int)
- session_id (str)
- model_version (str)
- score (float)
- components_json (json)
- created_at (ts)
```

### API Changes
```
POST /v1/mouse-vectors/compute
- Input: { batch_id | payload, org_id, workspace_id }
- Output: { vector_id, score_id, score, components }

GET /v1/mouse-profiles/{user_id}
- Output: { global, weekday, weekend, morning, afternoon, evening, night }

POST /v1/mouse-scores
- Input: { vector_id, user_id, scope_filters }
- Output: { score, components }
```

### Dependencies
- Qdrant vector database (cosine similarity, filtered search).
- Embedding model runtime (ONNX Runtime or similar).
- Background job queue for async processing.
- Feature version registry for scalers and caps.
- SQLite/Postgres for vector backup and audit.

---

## Integration Points

**Integration: Mouse Alpha Storage**
- Interaction Type: Depends on
- Changes Required: enqueue vectorization job after payload persistence
- Impact Assessment: Medium
- Backward Compatibility: Additive

**Integration: Telemetry Batches**
- Interaction Type: Depends on
- Changes Required: parse mouse/touch streams from batch payloads
- Impact Assessment: Medium
- Backward Compatibility: Additive

---

## Edge Cases & Error Scenarios

### Edge Cases
1. **No movement, only clicks**
   - **Scenario:** user only clicks buttons with minimal movement.
   - **Expected Behavior:** generate vector with movement metrics at 0 and click metrics populated.
   - **Handling:** mark low movement ratio.

2. **Touch-only sessions**
   - **Scenario:** mobile sessions with gestures but no mouse events.
   - **Expected Behavior:** touch features dominate; mouse-only features zeroed.
   - **Handling:** include input source ratios.

3. **High DPI devices**
   - **Scenario:** high pointer precision inflates speed and distance.
   - **Expected Behavior:** normalize by device pixel ratio and scaling.
   - **Handling:** apply DPI normalization prior to stats.

### Error Scenarios
1. **Qdrant unavailable**
   - **Trigger:** connection timeout or 5xx.
   - **User Impact:** score delayed.
   - **Error Message:** "Vector store unavailable. Score deferred."
   - **Recovery:** retry with exponential backoff; queue score for later processing.

2. **Embedding failure**
   - **Trigger:** model runtime error or version mismatch.
   - **User Impact:** no score returned.
   - **Error Message:** "Vectorization failed. Please retry."
   - **Recovery:** fail fast; log model version; alert on error rate.

### Validation Rules
- Minimum events to vectorize: 100 movement+click+scroll events (configurable).
- Maximum events per batch for realtime scoring: 2000 events (truncate tail).
- Movement interval, click interval, scroll interval capped at 5000 ms.

### Boundary Conditions
- Empty batch: return "insufficient_data".
- All events invalid: return "invalid_timing".

---

## Test Cases

### Unit Tests
- [ ] Test interval clipping at 5000 ms.
- [ ] Test negative duration handling.
- [ ] Test DPI normalization.
- [ ] Test embedding vector is exactly 256 dims.

### Integration Tests
- [ ] Test pipeline from telemetry batch -> vector -> score.
- [ ] Test Qdrant upsert and filtered query by user_id.
- [ ] Test time-of-day bucketing uses session timezone.
- [ ] Test SQL backup stored for every vector.

### E2E Tests
- [ ] Happy path: normal session returns score and updates profiles.
- [ ] Error path: Qdrant down defers scoring.
- [ ] Edge case: touch-only session yields valid vector.

### Performance Tests
- [ ] Vectorization P95 <= 10 ms for 500 events.
- [ ] Qdrant query P95 <= 15 ms.

### Security Tests
- [ ] Verify no DOM content or element selectors stored.
- [ ] Verify access control for profile lookup.

---

## Monitoring & Observability

### Metrics to Track
- Vectorization latency (P50/P95/P99)
- Qdrant query latency and error rates
- Percent of sessions skipped (insufficient_data, invalid_timing)
- Score distribution drift by org/workspace

---

## Rollout Plan

### Phases
1. **Phase 1:** Shadow mode vectorization only.
2. **Phase 2:** Enable scoring for internal orgs.
3. **Phase 3:** Gradual rollout with configurable thresholds.

### Feature Flags
- `mouse_vectorization_enabled`
- `mouse_scoring_enabled`
- `mouse_profiles_enabled`

---

## Open Questions

- [ ] Should we tune event thresholds by device type (mouse vs touch)?
- [ ] Do we want 7d/30d profiles for touch-only users separately?

---

## References

- `backend/api/features/_25_mouse_alpha/_01_schemas.py`
- `backend/api/features/_26_telemetry_batches/_01_schemas.py`
