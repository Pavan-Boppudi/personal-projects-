# Keyboard Behavioral Biometrics: Backend Vectorization and Scoring

**Status:** Draft
**Priority:** Critical
**Owner:** kbio Engineering Team
**Created:** 2026-02-01
**Last Updated:** 2026-02-01

---

## Overview

### Summary
Backend pipeline that cleans and normalizes raw keyboard telemetry, produces behavioral vectors with a low-latency embedding model, stores vectors in Qdrant, builds multiple user profiles (global, weekday/weekend, time-of-day), and returns a composite similarity score for authentication and fraud detection.

### Problem Statement
Raw keystroke telemetry is noisy and contains outliers, which destabilize downstream modeling. We need a deterministic, privacy-safe, low-latency backend that converts raw events into stable vectors, maintains multiple behavioral profiles per user, and produces a high-accuracy similarity score fast enough for realtime decisions.

### Goals
- Clean and normalize keystroke timing (dwell and inter-key intervals) with explicit outlier handling.
- Extract consistent, privacy-safe feature sets from raw events.
- Generate 256-dim embeddings using a Siamese/Transformer-style model with near-millisecond vectorization on typical session sizes.
- Maintain multiple profile vectors per user (global, weekday/weekend, time-of-day).
- Maintain temporal clusters and consistency metrics over time windows (7d/30d).
- Store and search vectors in Qdrant with per-user filtering and optional cross-user discovery.
- Persist vectors and features in SQLite/Postgres for backup, audit, and replay.
- Compute a composite AI score from multiple distance signals with explainable components.

### Non-Goals
- Client-side processing or ML inference.
- Capturing or reconstructing typed content.
- Training pipeline for embedding models (handled in a separate ML workflow).
- UI changes or end-user dashboards in this feature.
- Mouse or touch biometrics (keyboard-only).

---

## User Stories

### Primary User Story
**As a** security engineer,
**I want** a low-latency behavioral similarity score from keyboard telemetry,
**So that** I can detect bots and account takeovers during login or sensitive actions.

### Additional User Stories
1. **As a** data scientist,
   **I want** cleaned and normalized timing features,
   **So that** embedding models are stable across devices and sessions.

2. **As a** backend engineer,
   **I want** deterministic feature extraction and vectorization,
   **So that** scores are reproducible for audits and debugging.

3. **As a** compliance officer,
   **I want** strict privacy guarantees (no key content),
   **So that** keyboard biometrics remain compliant with data minimization standards.

---

## Functional Requirements

### Core Functionality
1. **Ingest keyboard telemetry** from existing batch payloads or keyboard alpha storage and assemble per-session event sequences.
2. **Clean and normalize** timing values using explicit outlier rules and invalid-event handling (before any feature extraction).
3. **Derive features** (timing, rhythm, zone transitions, pressure stats) from cleaned sequences.
4. **Normalize features** via robust scaling with versioned parameters.
5. **Generate 256-dim embeddings** via a low-latency inference path.
6. **Upsert vectors** into Qdrant with metadata and version tags.
7. **Maintain profile vectors** per user for global, weekday/weekend, and time-of-day segments.
8. **Maintain temporal clusters** and consistency/drift metrics over rolling windows.
9. **Compute composite score** from multiple distance measures.

### User Flow
1. SDK sends keyboard telemetry batch.
2. Backend stores batch and triggers vectorization pipeline.
3. Pipeline cleans events and extracts features.
4. Embedding model produces 256-dim vector.
5. Vector is persisted to SQLite/Postgres and upserted into Qdrant.
6. Profile vectors and temporal clusters are updated for applicable segments.
7. Distances are computed and combined into a score.
8. Score is persisted and returned to the requesting workflow.

### Acceptance Criteria
- [ ] Dwell times > 5000 ms are capped at 5000 ms before feature extraction.
- [ ] Inter-key flight times > 5000 ms are capped at 5000 ms before feature extraction.
- [ ] Negative or inverted timestamps are handled deterministically (flagged and excluded from timing features).
- [ ] Data cleaning is always executed before feature extraction or vectorization.
- [ ] Embedding vectors are exactly 256 dimensions (or 128 when explicitly requested).
- [ ] Vectorization rejects sessions below MIN_EVENTS with status=insufficient_data.
- [ ] Vectors persist alongside per-feature diagnostics and quality metadata for auditability.
- [ ] Vectors are L2-normalized prior to similarity search and clustering.
- [ ] Profiles and clusters update only when quality score meets minimum threshold.
- [ ] Vectorization P50 latency <= 2 ms and P95 latency <= 10 ms for a 128-event session on standard CPU.
- [ ] Qdrant similarity query P95 latency <= 15 ms for per-user profile search.
- [ ] Global, weekday/weekend, and time-of-day profile vectors are created once minimum samples are met.
- [ ] Temporal cluster profiles (7d/30d) and consistency metrics are updated for eligible users.
- [ ] Every vector is persisted to SQLite/Postgres (backup) and Qdrant (fast search).
- [ ] Composite score includes individual distance components and a final 0-100 score.
- [ ] No typed content or key identity is stored or logged.

---

## Technical Implementation

### Architecture Overview
- **Ingestion:** Telemetry batches or keyboard alpha payloads are stored and queued.
- **Preprocessing:** Cleaning, session segmentation, and feature extraction.
- **Embedding:** Siamese/Transformer encoder produces fixed-size vectors.
- **Vector Store:** Qdrant stores vectors with metadata filters.
- **Scoring:** Distances to multiple profiles are combined into a composite score.
- **Profiles + Clusters (SQLite):** vectors update per-user profiles and k-means-style clusters for drift tracking and confidence gating.

### Profile + Cluster Updates (SQLite Phase)
- **Vector normalization:** L2-normalize vectors before similarity search and clustering.
- **Quality gating:** only update profiles/clusters if quality score >= `MIN_QUALITY_SCORE` (default 0.7).
- **Profile update:** online mean for `global`, `day_type`, and `time_of_day` scopes.
- **Cluster update:** assign to nearest centroid by cosine distance; create new cluster if distance exceeds threshold and `K` not reached.

### Data Cleaning and Normalization (First Stage)
- **Ordering:** clean -> feature extraction -> embedding -> storage -> scoring (no exceptions).
- **Outlier capping:** dwell and flight times are capped at 5000 ms (5 seconds).
- **Gap normalization:** inter-key gaps > 5000 ms are capped at 5000 ms.
- **Negative or inverted timestamps:** set to 0 and excluded from timing stats.
- **Missing keyup:** exclude from dwell metrics; allow for non-timing and count metrics.
- **Session segmentation:** gaps >= 30 seconds split into sub-sessions; discard tails below min events.
- **Pressure clamping:** clamp pressure to [0.0, 1.0].
- **Robust scaling:** median/IQR scaling by feature_version; scaler params are versioned.

### Feature Extraction and Embedding (256D)
The embedding vector is a 256-dim, privacy-safe representation derived from cleaned events. Each dimension is explicitly defined to ensure explainability and stable similarity behavior. All timing values are computed after capping and normalization rules above.

#### Embedding Dimensions (1 line per dimension)
- dim_001: dwell_mean_ms (mean of dwell time)
- dim_002: dwell_median_ms (median of dwell time)
- dim_003: dwell_std_ms (standard deviation of dwell time)
- dim_004: dwell_cv (coefficient of variation of dwell time)
- dim_005: dwell_p10_ms (10th percentile of dwell time)
- dim_006: dwell_p25_ms (25th percentile of dwell time)
- dim_007: dwell_p75_ms (75th percentile of dwell time)
- dim_008: dwell_p90_ms (90th percentile of dwell time)
- dim_009: dwell_min_ms (minimum of dwell time)
- dim_010: dwell_max_ms (maximum of dwell time)
- dim_011: dwell_iqr_ms (interquartile range of dwell time)
- dim_012: dwell_mad_ms (median absolute deviation of dwell time)
- dim_013: dwell_skew (skewness of dwell time)
- dim_014: dwell_kurtosis (kurtosis of dwell time)
- dim_015: dwell_trimmed_mean_10_ms (10% trimmed mean of dwell time)
- dim_016: dwell_winsor_mean_10_ms (10% winsorized mean of dwell time)
- dim_017: dwell_entropy (binned entropy of dwell time)
- dim_018: dwell_gini (Gini concentration of dwell time)
- dim_019: dwell_burstiness (burstiness index of dwell time)
- dim_020: dwell_trend_slope (linear trend slope of dwell time)
- dim_021: dwell_trend_r2 (trend R^2 of dwell time)
- dim_022: dwell_autocorr_lag1 (autocorrelation lag-1 of dwell time)
- dim_023: dwell_autocorr_lag2 (autocorrelation lag-2 of dwell time)
- dim_024: dwell_rmssd (RMSSD (short-term variability) of dwell time)
- dim_025: flight_mean_ms (mean of flight time (keyup->keydown))
- dim_026: flight_median_ms (median of flight time (keyup->keydown))
- dim_027: flight_std_ms (standard deviation of flight time (keyup->keydown))
- dim_028: flight_cv (coefficient of variation of flight time (keyup->keydown))
- dim_029: flight_p10_ms (10th percentile of flight time (keyup->keydown))
- dim_030: flight_p25_ms (25th percentile of flight time (keyup->keydown))
- dim_031: flight_p75_ms (75th percentile of flight time (keyup->keydown))
- dim_032: flight_p90_ms (90th percentile of flight time (keyup->keydown))
- dim_033: flight_min_ms (minimum of flight time (keyup->keydown))
- dim_034: flight_max_ms (maximum of flight time (keyup->keydown))
- dim_035: flight_iqr_ms (interquartile range of flight time (keyup->keydown))
- dim_036: flight_mad_ms (median absolute deviation of flight time (keyup->keydown))
- dim_037: flight_skew (skewness of flight time (keyup->keydown))
- dim_038: flight_kurtosis (kurtosis of flight time (keyup->keydown))
- dim_039: flight_trimmed_mean_10_ms (10% trimmed mean of flight time (keyup->keydown))
- dim_040: flight_winsor_mean_10_ms (10% winsorized mean of flight time (keyup->keydown))
- dim_041: flight_entropy (binned entropy of flight time (keyup->keydown))
- dim_042: flight_gini (Gini concentration of flight time (keyup->keydown))
- dim_043: flight_burstiness (burstiness index of flight time (keyup->keydown))
- dim_044: flight_trend_slope (linear trend slope of flight time (keyup->keydown))
- dim_045: flight_trend_r2 (trend R^2 of flight time (keyup->keydown))
- dim_046: flight_autocorr_lag1 (autocorrelation lag-1 of flight time (keyup->keydown))
- dim_047: flight_autocorr_lag2 (autocorrelation lag-2 of flight time (keyup->keydown))
- dim_048: flight_rmssd (RMSSD (short-term variability) of flight time (keyup->keydown))
- dim_049: interkey_mean_ms (mean of inter-key time (keydown->keydown))
- dim_050: interkey_median_ms (median of inter-key time (keydown->keydown))
- dim_051: interkey_std_ms (standard deviation of inter-key time (keydown->keydown))
- dim_052: interkey_cv (coefficient of variation of inter-key time (keydown->keydown))
- dim_053: interkey_p10_ms (10th percentile of inter-key time (keydown->keydown))
- dim_054: interkey_p25_ms (25th percentile of inter-key time (keydown->keydown))
- dim_055: interkey_p75_ms (75th percentile of inter-key time (keydown->keydown))
- dim_056: interkey_p90_ms (90th percentile of inter-key time (keydown->keydown))
- dim_057: interkey_min_ms (minimum of inter-key time (keydown->keydown))
- dim_058: interkey_max_ms (maximum of inter-key time (keydown->keydown))
- dim_059: interkey_iqr_ms (interquartile range of inter-key time (keydown->keydown))
- dim_060: interkey_mad_ms (median absolute deviation of inter-key time (keydown->keydown))
- dim_061: interkey_skew (skewness of inter-key time (keydown->keydown))
- dim_062: interkey_kurtosis (kurtosis of inter-key time (keydown->keydown))
- dim_063: interkey_trimmed_mean_10_ms (10% trimmed mean of inter-key time (keydown->keydown))
- dim_064: interkey_winsor_mean_10_ms (10% winsorized mean of inter-key time (keydown->keydown))
- dim_065: interkey_entropy (binned entropy of inter-key time (keydown->keydown))
- dim_066: interkey_gini (Gini concentration of inter-key time (keydown->keydown))
- dim_067: interkey_burstiness (burstiness index of inter-key time (keydown->keydown))
- dim_068: interkey_trend_slope (linear trend slope of inter-key time (keydown->keydown))
- dim_069: interkey_trend_r2 (trend R^2 of inter-key time (keydown->keydown))
- dim_070: interkey_autocorr_lag1 (autocorrelation lag-1 of inter-key time (keydown->keydown))
- dim_071: interkey_autocorr_lag2 (autocorrelation lag-2 of inter-key time (keydown->keydown))
- dim_072: interkey_rmssd (RMSSD (short-term variability) of inter-key time (keydown->keydown))
- dim_073: keyups_mean_ms (mean of inter-key time (keyup->keyup))
- dim_074: keyups_median_ms (median of inter-key time (keyup->keyup))
- dim_075: keyups_std_ms (standard deviation of inter-key time (keyup->keyup))
- dim_076: keyups_cv (coefficient of variation of inter-key time (keyup->keyup))
- dim_077: keyups_p10_ms (10th percentile of inter-key time (keyup->keyup))
- dim_078: keyups_p25_ms (25th percentile of inter-key time (keyup->keyup))
- dim_079: keyups_p75_ms (75th percentile of inter-key time (keyup->keyup))
- dim_080: keyups_p90_ms (90th percentile of inter-key time (keyup->keyup))
- dim_081: keyups_min_ms (minimum of inter-key time (keyup->keyup))
- dim_082: keyups_max_ms (maximum of inter-key time (keyup->keyup))
- dim_083: keyups_iqr_ms (interquartile range of inter-key time (keyup->keyup))
- dim_084: keyups_mad_ms (median absolute deviation of inter-key time (keyup->keyup))
- dim_085: keyups_skew (skewness of inter-key time (keyup->keyup))
- dim_086: keyups_kurtosis (kurtosis of inter-key time (keyup->keyup))
- dim_087: keyups_trimmed_mean_10_ms (10% trimmed mean of inter-key time (keyup->keyup))
- dim_088: keyups_winsor_mean_10_ms (10% winsorized mean of inter-key time (keyup->keyup))
- dim_089: keyups_entropy (binned entropy of inter-key time (keyup->keyup))
- dim_090: keyups_gini (Gini concentration of inter-key time (keyup->keyup))
- dim_091: keyups_burstiness (burstiness index of inter-key time (keyup->keyup))
- dim_092: keyups_trend_slope (linear trend slope of inter-key time (keyup->keyup))
- dim_093: keyups_trend_r2 (trend R^2 of inter-key time (keyup->keyup))
- dim_094: keyups_autocorr_lag1 (autocorrelation lag-1 of inter-key time (keyup->keyup))
- dim_095: keyups_autocorr_lag2 (autocorrelation lag-2 of inter-key time (keyup->keyup))
- dim_096: keyups_rmssd (RMSSD (short-term variability) of inter-key time (keyup->keyup))
- dim_097: zone_01_freq (fraction of events in zone 1)
- dim_098: zone_02_freq (fraction of events in zone 2)
- dim_099: zone_03_freq (fraction of events in zone 3)
- dim_100: zone_04_freq (fraction of events in zone 4)
- dim_101: zone_05_freq (fraction of events in zone 5)
- dim_102: zone_06_freq (fraction of events in zone 6)
- dim_103: zone_07_freq (fraction of events in zone 7)
- dim_104: zone_08_freq (fraction of events in zone 8)
- dim_105: zone_09_freq (fraction of events in zone 9)
- dim_106: zone_10_freq (fraction of events in zone 10)
- dim_107: zone_11_freq (fraction of events in zone 11)
- dim_108: zone_01_dwell_mean_ms (mean dwell in zone 1)
- dim_109: zone_02_dwell_mean_ms (mean dwell in zone 2)
- dim_110: zone_03_dwell_mean_ms (mean dwell in zone 3)
- dim_111: zone_04_dwell_mean_ms (mean dwell in zone 4)
- dim_112: zone_05_dwell_mean_ms (mean dwell in zone 5)
- dim_113: zone_06_dwell_mean_ms (mean dwell in zone 6)
- dim_114: zone_07_dwell_mean_ms (mean dwell in zone 7)
- dim_115: zone_08_dwell_mean_ms (mean dwell in zone 8)
- dim_116: zone_09_dwell_mean_ms (mean dwell in zone 9)
- dim_117: zone_10_dwell_mean_ms (mean dwell in zone 10)
- dim_118: zone_11_dwell_mean_ms (mean dwell in zone 11)
- dim_119: zone_01_flight_mean_ms (mean flight after zone 1)
- dim_120: zone_02_flight_mean_ms (mean flight after zone 2)
- dim_121: zone_03_flight_mean_ms (mean flight after zone 3)
- dim_122: zone_04_flight_mean_ms (mean flight after zone 4)
- dim_123: zone_05_flight_mean_ms (mean flight after zone 5)
- dim_124: zone_06_flight_mean_ms (mean flight after zone 6)
- dim_125: zone_07_flight_mean_ms (mean flight after zone 7)
- dim_126: zone_08_flight_mean_ms (mean flight after zone 8)
- dim_127: zone_09_flight_mean_ms (mean flight after zone 9)
- dim_128: zone_10_flight_mean_ms (mean flight after zone 10)
- dim_129: zone_11_flight_mean_ms (mean flight after zone 11)
- dim_130: zone_01_dwell_std_ms (dwell std dev in zone 1)
- dim_131: zone_02_dwell_std_ms (dwell std dev in zone 2)
- dim_132: zone_03_dwell_std_ms (dwell std dev in zone 3)
- dim_133: zone_04_dwell_std_ms (dwell std dev in zone 4)
- dim_134: zone_05_dwell_std_ms (dwell std dev in zone 5)
- dim_135: zone_06_dwell_std_ms (dwell std dev in zone 6)
- dim_136: zone_07_dwell_std_ms (dwell std dev in zone 7)
- dim_137: zone_08_dwell_std_ms (dwell std dev in zone 8)
- dim_138: zone_09_dwell_std_ms (dwell std dev in zone 9)
- dim_139: zone_10_dwell_std_ms (dwell std dev in zone 10)
- dim_140: zone_11_dwell_std_ms (dwell std dev in zone 11)
- dim_141: zone_01_flight_std_ms (flight std dev after zone 1)
- dim_142: zone_02_flight_std_ms (flight std dev after zone 2)
- dim_143: zone_03_flight_std_ms (flight std dev after zone 3)
- dim_144: zone_04_flight_std_ms (flight std dev after zone 4)
- dim_145: zone_05_flight_std_ms (flight std dev after zone 5)
- dim_146: zone_06_flight_std_ms (flight std dev after zone 6)
- dim_147: zone_07_flight_std_ms (flight std dev after zone 7)
- dim_148: zone_08_flight_std_ms (flight std dev after zone 8)
- dim_149: zone_09_flight_std_ms (flight std dev after zone 9)
- dim_150: zone_10_flight_std_ms (flight std dev after zone 10)
- dim_151: zone_11_flight_std_ms (flight std dev after zone 11)
- dim_152: zone_01_pressure_mean (mean pressure in zone 1)
- dim_153: zone_02_pressure_mean (mean pressure in zone 2)
- dim_154: zone_03_pressure_mean (mean pressure in zone 3)
- dim_155: zone_04_pressure_mean (mean pressure in zone 4)
- dim_156: zone_05_pressure_mean (mean pressure in zone 5)
- dim_157: zone_06_pressure_mean (mean pressure in zone 6)
- dim_158: zone_07_pressure_mean (mean pressure in zone 7)
- dim_159: zone_08_pressure_mean (mean pressure in zone 8)
- dim_160: zone_09_pressure_mean (mean pressure in zone 9)
- dim_161: zone_10_pressure_mean (mean pressure in zone 10)
- dim_162: zone_11_pressure_mean (mean pressure in zone 11)
- dim_163: keyclass_alpha_freq (fraction of events in alpha class)
- dim_164: keyclass_number_freq (fraction of events in number class)
- dim_165: keyclass_symbol_freq (fraction of events in symbol class)
- dim_166: keyclass_space_freq (fraction of events in space class)
- dim_167: keyclass_enter_freq (fraction of events in enter class)
- dim_168: keyclass_backspace_freq (fraction of events in backspace class)
- dim_169: keyclass_delete_freq (fraction of events in delete class)
- dim_170: keyclass_tab_freq (fraction of events in tab class)
- dim_171: keyclass_escape_freq (fraction of events in escape class)
- dim_172: keyclass_arrow_freq (fraction of events in arrow class)
- dim_173: keyclass_modifier_freq (fraction of events in modifier class)
- dim_174: keyclass_function_freq (fraction of events in function class)
- dim_175: keyclass_unknown_freq (fraction of events in unknown class)
- dim_176: xclass_alpha_to_alpha_flight_mean_ms (mean flight from alpha to alpha)
- dim_177: xclass_alpha_to_number_flight_mean_ms (mean flight from alpha to number)
- dim_178: xclass_alpha_to_symbol_flight_mean_ms (mean flight from alpha to symbol)
- dim_179: xclass_alpha_to_nav_flight_mean_ms (mean flight from alpha to nav)
- dim_180: xclass_number_to_alpha_flight_mean_ms (mean flight from number to alpha)
- dim_181: xclass_number_to_number_flight_mean_ms (mean flight from number to number)
- dim_182: xclass_number_to_symbol_flight_mean_ms (mean flight from number to symbol)
- dim_183: xclass_number_to_nav_flight_mean_ms (mean flight from number to nav)
- dim_184: xclass_symbol_to_alpha_flight_mean_ms (mean flight from symbol to alpha)
- dim_185: xclass_symbol_to_number_flight_mean_ms (mean flight from symbol to number)
- dim_186: xclass_symbol_to_symbol_flight_mean_ms (mean flight from symbol to symbol)
- dim_187: xclass_symbol_to_nav_flight_mean_ms (mean flight from symbol to nav)
- dim_188: xclass_nav_to_alpha_flight_mean_ms (mean flight from nav to alpha)
- dim_189: xclass_nav_to_number_flight_mean_ms (mean flight from nav to number)
- dim_190: xclass_nav_to_symbol_flight_mean_ms (mean flight from nav to symbol)
- dim_191: xclass_nav_to_nav_flight_mean_ms (mean flight from nav to nav)
- dim_192: backspace_rate (backspace events / total events)
- dim_193: delete_rate (delete events / total events)
- dim_194: edit_key_fraction (edit keys (backspace+delete+arrows) fraction)
- dim_195: correction_latency_mean_ms (mean time from error to correction)
- dim_196: correction_latency_p90_ms (90th percentile correction latency)
- dim_197: error_cluster_mean (mean length of correction clusters)
- dim_198: error_cluster_p90 (90th percentile correction cluster length)
- dim_199: correction_burst_rate (correction clusters per minute)
- dim_200: undo_ratio (backspace / (backspace+delete) ratio)
- dim_201: pause_count_500ms (count of pauses >= 500 ms)
- dim_202: pause_count_1000ms (count of pauses >= 1000 ms)
- dim_203: pause_mean_ms (mean pause duration)
- dim_204: pause_p90_ms (90th percentile pause duration)
- dim_205: longest_pause_ms (longest pause duration)
- dim_206: burst_mean_len (mean burst length (#keys between pauses))
- dim_207: burst_p90_len (90th percentile burst length)
- dim_208: burst_rate_per_min (bursts per minute)
- dim_209: idle_fraction (fraction of session time idle)
- dim_210: active_fraction (fraction of session time active)
- dim_211: early_late_dwell_ratio (mean dwell first third / last third)
- dim_212: early_late_flight_ratio (mean flight first third / last third)
- dim_213: middle_edge_dwell_ratio (mean dwell middle third / edges)
- dim_214: segment_dwell_cv (CV of dwell means across thirds)
- dim_215: segment_flight_cv (CV of flight means across thirds)
- dim_216: segment_speed_slope (typing speed slope across thirds)
- dim_217: segment_speed_r2 (typing speed trend R^2 across thirds)
- dim_218: segment_pause_delta (pause rate delta (early vs late))
- dim_219: segment_error_delta (error rate delta (early vs late))
- dim_220: session_consistency_index (1 - normalized variance across thirds)
- dim_221: left_hand_ratio (fraction of events in left-hand zones)
- dim_222: right_hand_ratio (fraction of events in right-hand zones)
- dim_223: alternation_rate (rate of left/right alternation)
- dim_224: same_hand_rate (rate of consecutive same-hand events)
- dim_225: same_finger_rate (rate of consecutive same-finger zones)
- dim_226: l2r_flight_mean_ms (mean flight left->right)
- dim_227: r2l_flight_mean_ms (mean flight right->left)
- dim_228: dominant_hand_index (abs(left_ratio - right_ratio))
- dim_229: hand_switch_entropy (entropy of hand transitions)
- dim_230: cross_hand_burst_ratio (bursts that switch hands / total bursts)
- dim_231: hour_sin (sin(local hour * 2pi/24))
- dim_232: hour_cos (cos(local hour * 2pi/24))
- dim_233: dow_sin (sin(local day-of-week * 2pi/7))
- dim_234: dow_cos (cos(local day-of-week * 2pi/7))
- dim_235: is_weekend (1 if local day is weekend else 0)
- dim_236: session_duration_ms (total session duration in ms)
- dim_237: session_event_count (number of keystroke events)
- dim_238: session_active_time_ms (active time excluding pauses >= 500ms)
- dim_239: session_idle_time_ms (idle time from pauses >= 500ms)
- dim_240: event_density_per_min (events per minute)
- dim_241: pressure_mean (mean pressure)
- dim_242: pressure_std (pressure standard deviation)
- dim_243: pressure_p10 (10th percentile pressure)
- dim_244: pressure_p90 (90th percentile pressure)
- dim_245: pressure_cv (pressure coefficient of variation)
- dim_246: pressure_skew (pressure skewness)
- dim_247: pressure_kurtosis (pressure kurtosis)
- dim_248: pressure_entropy (binned pressure entropy)
- dim_249: composed_rate (fraction of events with IME composition)
- dim_250: repeat_rate (fraction of auto-repeat events)
- dim_251: untrusted_rate (fraction of untrusted events)
- dim_252: modifier_rate (fraction with modifier held)
- dim_253: caps_lock_rate (fraction with caps lock on)
- dim_254: num_lock_rate (fraction with num lock on)
- dim_255: touch_keyboard_rate (fraction from touch keyboard source)
- dim_256: ime_active_rate (fraction of events during IME active)

### Temporal Clustering and Profile Consistency
- **Profile scopes:** global, weekday, weekend, morning, afternoon, evening, night.
- **Rolling profiles:** maintain 7-day and 30-day profiles using EMA or sample-weighted averaging.
- **Consistency metrics:** drift slope, stability index, and variance vs baseline for each profile.
- **Session eligibility:** update profiles only when min events and min active time thresholds are met.
- **Cluster updates:** daily batch job recomputes rolling profiles and flags anomalous shifts.

### Vector Storage Strategy
- **Primary backup:** store vectors and features in SQLite/Postgres for audit, replay, and model backfills.
- **Fast search:** upsert the same vectors into Qdrant for low-latency similarity queries.
- **Consistency:** each vector has `feature_version`, `model_version`, and `qdrant_id` for traceability.

### Scoring and Anomaly Interpretation
- **Distance metric:** cosine distance is primary (1 - cosine similarity).
- **Distances computed:** global, day-type, time-of-day, 7d, 30d profiles.
- **Composite score:**
```text
score_raw = w_g*d_global + w_d*d_day + w_t*d_time + w_7*d_7d + w_30*d_30d
anomaly_score = 100 * sigmoid((score_raw - threshold) / scale)
```
- **Interpretation:** higher distance and higher anomaly_score indicate stronger behavioral anomaly.

### Components Affected
- **backend/api/features/_26_telemetry_batches:** emit vectorization job on batch create.
- **backend/api/features/_24_keyboard_alpha:** optional fallback source for keyboard payloads.
- **backend/api/features/_16_sessions:** session metadata and time zone lookup.
- **backend/api/core:** add vectorization, scoring, and Qdrant client modules.

### Data Model Changes
```
Table: keyboard_features
- id (int, pk)
- org_id (int)
- workspace_id (int)
- user_id (int)
- session_id (str)
- batch_id (int)
- feature_version (str)
- features_json (json)
- created_at (ts)

Table: keyboard_vectors
- id (int, pk)
- org_id (int)
- workspace_id (int)
- user_id (int)
- session_id (str)
- session_pulse (int | null)
- keyboard_alpha_id (int | null)
- profile_scope (enum: global|day_type|time_of_day|session)
- day_type (enum: weekday|weekend|null)
- time_bucket (enum: morning|afternoon|evening|night|null)
- model_version (str)
- feature_version (str)
- vector_dim (int)
- vector_json (json)
- features_json (json) // feature name -> value
- quality_json (json)  // quality score + diagnostics
- qdrant_id (str | null)
- sample_count (int)
- created_at (ts)

Table: keyboard_vector_profiles
- id (int, pk)
- org_id (int)
- workspace_id (int)
- user_id (int)
- profile_scope (enum: global|day_type|time_of_day)
- day_type (enum: weekday|weekend|null)
- time_bucket (enum: morning|afternoon|evening|night|null)
- model_version (str)
- feature_version (str)
- vector_dim (int)
- vector_json (json)
- sample_count (int)
- quality_avg (float)
- stats_json (json)
- created_at (ts)

Table: keyboard_vector_clusters
- id (int, pk)
- org_id (int)
- workspace_id (int)
- user_id (int)
- cluster_index (int)
- profile_scope (enum: global|day_type|time_of_day)
- day_type (enum: weekday|weekend|null)
- time_bucket (enum: morning|afternoon|evening|night|null)
- model_version (str)
- feature_version (str)
- vector_dim (int)
- centroid_json (json)
- sample_count (int)
- distance_sum (float)
- distance_avg (float)
- active (bool)
- metrics_json (json)
- created_at (ts)

Table: keyboard_vector_cluster_assignments
- id (int, pk)
- cluster_id (int)
- vector_id (int)
- distance (float)
- created_at (ts)

Table: keyboard_scores
- id (int, pk)
- org_id (int)
- workspace_id (int)
- user_id (int)
- session_id (str)
- model_version (str)
- score (float)
- components_json (json)  // distances, weights, thresholds
- created_at (ts)
```
Notes:
- `keyboard_vectors.vector` is the SQL backup for every embedding.
- `qdrant_id` links the SQL record to the Qdrant point for fast search.

### API Changes
```
POST /v1/keyboard-vectors/compute
- Input: { session_id, session_pulse?, keyboard_alpha_id?, org_id, workspace_id, user_id?, vector_dim? }
- Output: { vector_id, vector_dim, vector, quality, features }

GET /v1/keyboard-profiles/{user_id}
- Output: { global, weekday, weekend, morning, afternoon, evening, night }

POST /v1/keyboard-scores
- Input: { vector_id, user_id, scope_filters }
- Output: { score, components }
```

### Dependencies
- Qdrant vector database (cosine similarity, filtered search).
- Embedding model runtime (ONNX Runtime or similar).
- Background job queue for async processing (e.g., Celery/RQ).
- Feature versioning registry (model + scaler metadata).
- SQLite/Postgres for vector backup and audit.

---

## Integration Points

**Integration: Telemetry Batches**
- Interaction Type: Depends on
- Changes Required: enqueue vectorization job after batch persistence
- Impact Assessment: Medium
- Backward Compatibility: Additive

**Integration: Keyboard Alpha Storage**
- Interaction Type: Depends on
- Changes Required: fallback ingestion path when batch is unavailable
- Impact Assessment: Low
- Backward Compatibility: Additive

**Integration: Session Identity Management**
- Interaction Type: Depends on
- Changes Required: session timezone and user_id resolution for profile bucketing
- Impact Assessment: Medium
- Backward Compatibility: Additive

**Integration: Privacy/Consent**
- Interaction Type: Depends on
- Changes Required: skip vectorization if consent is denied or redacted
- Impact Assessment: High
- Backward Compatibility: Additive

---

## Edge Cases & Error Scenarios

### Edge Cases
1. **Missing keyup events**
   - **Scenario:** keyup timestamp is 0 for some events.
   - **Expected Behavior:** exclude from dwell features; allow flight features if possible.
   - **Handling:** mark event as incomplete and record count in diagnostics.

2. **Out-of-order timestamps**
   - **Scenario:** keyup < keydown or negative durations.
   - **Expected Behavior:** cap duration at 0 and exclude from timing stats.
   - **Handling:** mark invalid timing flag; retain for non-timing features only.

3. **Large idle gaps**
   - **Scenario:** inter-key gap > 30 seconds.
   - **Expected Behavior:** split into multiple sub-sessions.
   - **Handling:** create additional vectors or discard tail if below min events.

4. **Low event counts**
   - **Scenario:** fewer than 20 keystrokes in a batch.
   - **Expected Behavior:** do not create a vector; return "insufficient_data".
   - **Handling:** store features but skip vectorization.

5. **IME composition bursts**
   - **Scenario:** large composed sequences with few keyup events.
   - **Expected Behavior:** include composition ratio feature; reduce dwell reliance.
   - **Handling:** flag composition and apply IME-aware feature set.

6. **Profile insufficient samples**
   - **Scenario:** user has fewer than minimum sessions in a time bucket.
   - **Expected Behavior:** do not create or update that profile bucket.
   - **Handling:** return profile status as "insufficient_samples".

### Error Scenarios
1. **Qdrant unavailable**
   - **Trigger:** connection timeout or 5xx.
   - **User Impact:** score may be delayed.
   - **Error Message:** "Vector store unavailable. Score deferred."
   - **Recovery:** retry with exponential backoff; queue score for later processing.

2. **Embedding model failure**
   - **Trigger:** model runtime error or version mismatch.
   - **User Impact:** no score returned.
   - **Error Message:** "Vectorization failed. Please retry."
   - **Recovery:** fail fast, log model version, alert on error rate.

3. **Invalid payload schema**
   - **Trigger:** missing required fields or malformed events.
   - **User Impact:** batch rejected.
   - **Error Message:** "Invalid keyboard telemetry payload."
   - **Recovery:** respond 400 with schema errors and do not enqueue.

### Validation Rules
- Dwell time must be within [0, 5000] ms after normalization.
- Flight time must be within [0, 5000] ms after normalization.
- Minimum keystrokes to vectorize: 20 events (configurable).
- Maximum events per batch for realtime scoring: 500 events (truncate tail).
- Time bucket uses session-local time; fallback to org default timezone.
- Minimum sessions per profile bucket: 3 sessions (or 1000 events), configurable.

### Boundary Conditions
- Empty batch: skip vectorization and return "insufficient_data".
- All events invalid: return "invalid_timing".
- Extreme pressure values: clamp to [0.0, 1.0].

---

## Test Cases

### Unit Tests
- [ ] Test dwell-time clipping at 5000 ms.
- [ ] Test flight-time clipping at 5000 ms.
- [ ] Test negative duration handling (excluded from timing stats).
- [ ] Test min-event threshold prevents vectorization.
- [ ] Test IME ratio feature when COMPOSED flag is set.
- [ ] Test embedding vector is exactly 256 dims.

### Integration Tests
- [ ] Test pipeline from telemetry batch -> vector -> score.
- [ ] Test Qdrant upsert and filtered query by user_id.
- [ ] Test profile update for weekday vs weekend.
- [ ] Test time-of-day bucketing uses session timezone.
- [ ] Test vector backup stored in SQLite/Postgres for every Qdrant upsert.
- [ ] Test rolling 7d/30d profile updates.

### E2E Tests
- [ ] Happy path: normal login batch returns score and updates profiles.
- [ ] Error path: Qdrant down returns deferred score and retries.
- [ ] Edge case: short batch returns "insufficient_data".

### Performance Tests
- [ ] Vectorization P95 <= 10 ms for 128 events on CPU.
- [ ] Qdrant query P95 <= 15 ms with per-user filter.
- [ ] End-to-end scoring P95 <= 30 ms for realtime use.

### Security Tests
- [ ] Verify no key content is persisted or logged.
- [ ] Verify access control for profile lookup.
- [ ] Verify payload validation rejects malformed events.

---

## UI/UX Considerations

- No UI changes in this feature.

---

## Security & Privacy

### Authentication Requirements
- API endpoints require org/workspace scoped auth.

### Authorization Rules
- Only authorized services can request profile vectors or scores.

### Data Privacy
- Store only metadata and derived features; never store key identity or content.

### Audit Logging
- Log vectorization requests, model version, and score outputs (no raw events).

---

## Performance Considerations

### Expected Load
- Up to 100k sessions/day per org in peak environments.

### Performance Requirements
- Vectorization P50 <= 2 ms and P95 <= 10 ms per session on CPU.
- Qdrant similarity query P95 <= 15 ms with per-user filter.

### Optimization Strategies
- Preallocate arrays and avoid per-event allocations in feature extraction.
- Use batch vectorization when multiple sessions arrive together.
- Cache scaler parameters and model weights in memory.

---

## Monitoring & Observability

### Metrics to Track
- Vectorization latency (P50/P95/P99)
- Qdrant query latency and error rates
- Percent of sessions skipped (insufficient_data, invalid_timing)
- Score distribution drift by org/workspace
- Profile stability index and drift slope (7d/30d)

### Alerts
- Vectorization error rate > 1% over 5 minutes
- Qdrant availability < 99.5% over 15 minutes

### Logging
- Log batch_id, model_version, feature_version, and outcome.

---

## Rollout Plan

### Phases
1. **Phase 1:** Feature extraction + vectorization without scoring (shadow mode).
2. **Phase 2:** Enable scoring for internal orgs; compare against baseline.
3. **Phase 3:** Gradual rollout with configurable thresholds per org.

### Feature Flags
- `keyboard_vectorization_enabled`
- `keyboard_scoring_enabled`
- `keyboard_profiles_enabled`

### Rollback Strategy
- Disable flags and continue storing raw telemetry only.

---

## Open Questions

- [ ] What is the final embedding dimension (128/256/512)?
- [ ] Should time-of-day include a "night" bucket (23:00-04:59) by default?
- [ ] What are the initial weights for composite scoring (global/day/time)?
- [ ] Do we need cross-user nearest-neighbor search for fraud ring detection in V1?

---

## References

- Keyboard Behavioral Biometrics Data Collection - JavaScript SDK (2026-01-31, user-provided spec)
- `prd-kbio-web-sdk.md`
- `backend/api/features/_24_keyboard_alpha/_01_schemas.py`
- `backend/api/features/_26_telemetry_batches/_01_schemas.py`
