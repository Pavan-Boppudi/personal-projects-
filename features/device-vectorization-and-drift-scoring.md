# Device Telemetry: Vectorization and Drift Scoring

**Status:** Draft
**Priority:** Critical
**Owner:** kbio Engineering Team
**Created:** 2026-02-01
**Last Updated:** 2026-02-01

---

## Overview

### Summary
Backend pipeline that cleans and normalizes device + network telemetry, generates device (128D), network (128D), and fused (256D) vectors, stores vectors in SQLite-first SQL tables, builds temporal profiles and clusters, and computes drift scores across sessions and profiles. Designed for “god-tier” vector quality with strict quality gates and repeatable profile construction, with a later path to Postgres + Qdrant.

### Problem Statement
Device and network telemetry signals drift over time due to browser/OS/GPU updates, configuration changes, or automation. We need deterministic vectors and drift scores that detect significant changes while tolerating normal evolution.

### Goals
- Clean and normalize device telemetry signals before vectorization.
- Generate fixed-dimension device (128D), network (128D), and fused (256D) vectors.
- Store vectors in SQLite tables (single source of truth for now) with quality scores and coverage.
- Compute drift scores for each device across rolling windows (7d/30d) and temporal profiles.
- Enforce vector quality gates for high-accuracy biometric matching and clustering.
- Build stable, high-fidelity profiles and clusters in SQL to maximize matching accuracy.
- Maintain stable vs. volatile signal weighting in the drift score.

### Non-Goals
- Client-side ML inference.
- Collecting permissioned signals without explicit user action.
- Cross-device fraud ring analysis (separate feature).
- Production Qdrant/ANN search (deferred to Postgres + Qdrant rollout).

---

## User Stories

### Primary User Story
**As a** security engineer,
**I want** a device drift score derived from telemetry vectors,
**So that** I can detect suspicious device changes during authentication.

### Additional User Stories
1. **As a** data scientist,
   **I want** explicit dimension definitions and feature scaling,
   **So that** device embeddings are consistent across releases.

2. **As a** backend engineer,
   **I want** SQL-backed vector storage and replay,
   **So that** model backfills and audits are reliable.

---

## Functional Requirements

### Core Functionality
1. **Ingest device telemetry** from device_alpha payloads or telemetry batches.
2. **Ingest network telemetry** from network_alpha payloads or telemetry batches.
3. **Clean and normalize** signals before any feature extraction.
4. **Generate embeddings**: device 128D, network 128D, fused 256D.
5. **Persist vectors** to SQLite tables with quality metadata.
6. **Build temporal profiles** (global, weekday/weekend, time-of-day, 7d, 30d).
7. **Build clusters** for device, network, and fused vectors in separate tables.
8. **Compute drift scores** against rolling baselines and temporal profiles.
9. **Compute cluster affinity** and store cluster assignments.
8. **Return drift results** with component distances and quality scores.

### User Flow
1. SDK sends device + network telemetry payloads.
2. Backend stores payloads and triggers vectorization.
3. Signals are cleaned, normalized, and encoded into vectors.
4. Vectors are saved to SQLite with quality metadata.
5. Temporal profiles are updated per device/user.
6. Clustering jobs assign vectors to clusters and update centroids.
7. Drift scores are computed vs. baseline and profile vectors.
8. Scores are stored and returned to the requesting workflow.

### Acceptance Criteria
- [ ] Device telemetry is cleaned before feature extraction.
- [ ] Device vectors are exactly 128D; network vectors are exactly 128D; fused vectors are exactly 256D.
- [ ] Every vector is stored in SQLite with a quality_score and coverage_json.
- [ ] Drift scores are computed for 7d and 30d windows when sample thresholds are met.
- [ ] Drift score includes component distances and profile-specific drift (global + temporal).
- [ ] Vectors below quality threshold are excluded from biometric matching.
- [ ] Clusters are stored in separate tables with centroid vectors and membership counts.
- [ ] No PII, DOM content, or raw text is stored.

---

## Technical Implementation

### Architecture Overview
- **Ingestion:** device_alpha + network_alpha payloads stored and queued.
- **Preprocessing:** cleaning, normalization, and feature encoding.
- **Embedding:** deterministic 128D device + 128D network + 256D fused vectors.
-- **Vector Store:** SQLite primary store (future Postgres + Qdrant).
- **Profiles:** temporal profile vectors per device/user.
- **Clustering:** scheduled SQL-first clustering jobs with centroid tables.
- **Scoring:** drift score and component distances with quality gates.

### Signal Generation and Profile Builder (MCP-enabled)
Use MCP tools (when available) to synthesize representative signal sets for:
- testing vector determinism and quality gates,
- validating clustering stability,
- generating profile baselines under controlled conditions.

If MCP tools are unavailable, fallback to SDK-collected telemetry and stored session batches.

### Data Cleaning and Normalization (First Stage)
- **Ordering:** clean -> feature encoding -> vectorization -> storage -> drift scoring.
- **Missing signals:** set to 0 with missing mask tracked per feature group.
- **Outlier caps:** cap numeric values (e.g., RTT, downlink, storage) at P99 thresholds.
- **Quantization:** bucketize highly granular values (e.g., viewport sizes) into bins.
- **Hashing:** categorical strings mapped to stable hash buckets (seeded, versioned).
- **Scaling:** median/IQR scaling by feature_version.

### Device Embedding Dimensions (128D)
- dim_001: screen_width_px (screen width in CSS pixels)
- dim_002: screen_height_px (screen height in CSS pixels)
- dim_003: screen_avail_width_px (available screen width)
- dim_004: screen_avail_height_px (available screen height)
- dim_005: device_pixel_ratio (devicePixelRatio)
- dim_006: screen_color_depth (screen color depth (bits))
- dim_007: screen_pixel_depth (screen pixel depth (bits))
- dim_008: viewport_width_px (viewport width)
- dim_009: viewport_height_px (viewport height)
- dim_010: viewport_aspect_ratio (viewport width/height ratio)
- dim_011: screen_aspect_ratio (screen width/height ratio)
- dim_012: orientation_angle (screen orientation angle)
- dim_013: orientation_is_portrait (1 if orientation is portrait)
- dim_014: orientation_is_landscape (1 if orientation is landscape)
- dim_015: cpu_hardware_concurrency (logical CPU cores)
- dim_016: memory_device_gb (approx device memory (GB))
- dim_017: memory_js_heap_size_limit_mb (JS heap size limit (MB))
- dim_018: memory_js_total_heap_mb (JS total heap size (MB))
- dim_019: memory_js_used_heap_mb (JS used heap size (MB))
- dim_020: memory_js_heap_used_ratio (JS heap used / total)
- dim_021: cpu_arch_bits (CPU bitness (32/64))
- dim_022: cpu_arch_is_arm (1 if CPU arch is ARM)
- dim_023: cpu_arch_is_x86 (1 if CPU arch is x86)
- dim_024: cpu_arch_is_other (1 if CPU arch is other)
- dim_025: storage_quota_mb (storage quota in MB)
- dim_026: storage_usage_mb (storage usage in MB)
- dim_027: storage_usage_ratio (storage usage / quota)
- dim_028: network_downlink_mbps (downlink Mbps)
- dim_029: network_rtt_ms (network round-trip time (ms))
- dim_030: network_effective_type_ord (effective type ordinal (unknown/2g/3g/4g/5g))
- dim_031: network_save_data (1 if save-data enabled)
- dim_032: connection_is_cellular (1 if effective type is cellular)
- dim_033: connection_is_slow (1 if rtt high or downlink low)
- dim_034: connection_is_metered (1 if save-data or cellular)
- dim_035: webgl_max_texture_size (max texture size)
- dim_036: webgl_max_renderbuffer_size (max renderbuffer size)
- dim_037: webgl_max_viewport_dim_x (max viewport width)
- dim_038: webgl_max_viewport_dim_y (max viewport height)
- dim_039: webgl_max_vertex_attribs (max vertex attribs)
- dim_040: webgl_max_vertex_uniforms (max vertex uniforms)
- dim_041: webgl_max_fragment_uniforms (max fragment uniforms)
- dim_042: webgl_max_varying_vectors (max varying vectors)
- dim_043: webgl_max_combined_texture_units (max combined texture units)
- dim_044: webgl_max_texture_image_units (max texture image units)
- dim_045: webgl_max_vertex_texture_units (max vertex texture units)
- dim_046: webgl_max_cube_map_texture_size (max cube map texture size)
- dim_047: webgl_max_anisotropy (max anisotropy)
- dim_048: webgl_max_samples (max MSAA samples (WebGL2))
- dim_049: webgl_max_draw_buffers (max draw buffers)
- dim_050: webgl_max_color_attachments (max color attachments)
- dim_051: webgl_max_uniform_block_size (max uniform block size)
- dim_052: webgl_max_tf_separate_attribs (max transform feedback separate attribs)
- dim_053: webgl_max_tf_separate_components (max transform feedback separate components)
- dim_054: webgl_max_tf_interleaved_components (max transform feedback interleaved components)
- dim_055: pixel_mean_luma (mean luma of offscreen render)
- dim_056: pixel_stdev_luma (stdev luma)
- dim_057: pixel_unique_colors (unique color count)
- dim_058: pixel_saturation_ratio (saturation ratio)
- dim_059: pixel_mean_delta (mean imperfection delta)
- dim_060: pixel_max_delta (max imperfection delta)
- dim_061: pixel_outlier_ratio (imperfection outlier ratio)
- dim_062: pixel_hotspots_count (count of imperfection hotspots)
- dim_063: pixel_hotspots_mean_delta (mean delta in hotspots)
- dim_064: pixel_hotspots_max_delta (max delta in hotspots)
- dim_065: pixel_hotspots_density (hotspots per pixel ratio)
- dim_066: pixel_uniformity (1 - normalized variance of luma)
- dim_067: pixel_rgb_hist_entropy (entropy of RGB histogram)
- dim_068: pixel_luma_hist_entropy (entropy of luma histogram)
- dim_069: pixel_edge_energy (edge energy of render)
- dim_070: pixel_imperfection_score (weighted imperfection score)
- dim_071: audio_mean (mean of audio sample vector)
- dim_072: audio_std (std dev of audio sample vector)
- dim_073: audio_p10 (10th percentile of audio sample vector)
- dim_074: audio_p90 (90th percentile of audio sample vector)
- dim_075: audio_peak (max absolute audio sample)
- dim_076: audio_energy (sum of squares of audio samples)
- dim_077: audio_entropy (entropy of audio sample distribution)
- dim_078: audio_zero_cross_rate (zero-crossing rate of audio samples)
- dim_079: prefers_dark (1 if prefers-color-scheme: dark)
- dim_080: prefers_light (1 if prefers-color-scheme: light)
- dim_081: prefers_reduced_motion (1 if prefers-reduced-motion)
- dim_082: prefers_contrast_more (1 if prefers-contrast: more)
- dim_083: prefers_contrast_less (1 if prefers-contrast: less)
- dim_084: color_gamut_srgb (1 if color gamut is sRGB)
- dim_085: color_gamut_p3 (1 if color gamut is P3)
- dim_086: color_gamut_rec2020 (1 if color gamut is Rec2020)
- dim_087: hdr_support (1 if HDR supported)
- dim_088: pdf_viewer_enabled (1 if built-in PDF viewer enabled)
- dim_089: cookie_enabled (1 if cookies enabled)
- dim_090: do_not_track (1 if DNT enabled)
- dim_091: webdriver (1 if webdriver/automation detected)
- dim_092: shared_array_buffer (1 if SharedArrayBuffer available)
- dim_093: plugins_length (number of plugins)
- dim_094: mime_types_length (number of mime types)
- dim_095: media_devices_audio_count (count of audio input devices)
- dim_096: media_devices_video_count (count of video input devices)
- dim_097: media_devices_output_count (count of audio output devices)
- dim_098: gamepads_count (count of gamepads)
- dim_099: bluetooth_api_available (1 if bluetooth API available)
- dim_100: usb_api_available (1 if USB API available)
- dim_101: hid_api_available (1 if HID API available)
- dim_102: serial_api_available (1 if serial API available)
- dim_103: wasm_supported (1 if WebAssembly supported)
- dim_104: cross_origin_isolated (1 if crossOriginIsolated)
- dim_105: hash_bucket_01 (signed hash bucket for categorical strings)
- dim_106: hash_bucket_02 (signed hash bucket for categorical strings)
- dim_107: hash_bucket_03 (signed hash bucket for categorical strings)
- dim_108: hash_bucket_04 (signed hash bucket for categorical strings)
- dim_109: hash_bucket_05 (signed hash bucket for categorical strings)
- dim_110: hash_bucket_06 (signed hash bucket for categorical strings)
- dim_111: hash_bucket_07 (signed hash bucket for categorical strings)
- dim_112: hash_bucket_08 (signed hash bucket for categorical strings)
- dim_113: hash_bucket_09 (signed hash bucket for categorical strings)
- dim_114: hash_bucket_10 (signed hash bucket for categorical strings)
- dim_115: hash_bucket_11 (signed hash bucket for categorical strings)
- dim_116: hash_bucket_12 (signed hash bucket for categorical strings)
- dim_117: hash_bucket_13 (signed hash bucket for categorical strings)
- dim_118: hash_bucket_14 (signed hash bucket for categorical strings)
- dim_119: hash_bucket_15 (signed hash bucket for categorical strings)
- dim_120: hash_bucket_16 (signed hash bucket for categorical strings)
- dim_121: missing_signal_ratio (missing signals / total signals)
- dim_122: stable_signal_coverage (coverage of stable signal group)
- dim_123: semi_stable_signal_coverage (coverage of semi-stable signal group)
- dim_124: volatile_signal_coverage (coverage of volatile signal group)
- dim_125: permissioned_signal_coverage (coverage of permissioned signal group)
- dim_126: device_confidence (confidence score from signal completeness)
- dim_127: entropy_stable_group (entropy of stable group features)
- dim_128: entropy_semi_group (entropy of semi-stable group features)

### Network Embedding Dimensions (128D)
128-dim vector built from `network_alpha` telemetry. The vector is deterministic, normalized, and versioned.

**Dimension groups (by range):**
- **dim_001-020:** connection class + RTT/downlink stats (p50/p90), effective type, save-data.
- **dim_021-040:** endpoint RTT stats + jitter/variance derived from successive samples.
- **dim_041-060:** resource timing p50/p90 (dns/connect/ttfb/response) + counts.
- **dim_061-080:** stability ratios (low-latency streaks, variance CVs, missing-signal ratios).
- **dim_081-100:** online/offline + webrtc availability + cellular/mobile indicators.
- **dim_101-120:** hashed categorical buckets (connection type, effective type, carrier class).
- **dim_121-128:** coverage + confidence (missing ratio, sample sufficiency, entropy).

### Fused Device + Network Vector (256D)
Concatenate **device 128D + network 128D** into a 256D vector for cross-signal matching and temporal profile drift.

### Drift Scoring
- **Distance metric:** cosine distance between current vector and baseline vectors.
- **Baselines:** last known stable baseline, 7-day rolling, 30-day rolling.
- **Component distances:** stable signals, semi-stable signals, volatile signals.
- **Drift score:**
```text
score_raw = w_s*d_stable + w_m*d_semi + w_v*d_volatile + w_7*d_7d + w_30*d_30d
anomaly_score = 100 * sigmoid((score_raw - threshold) / scale)
```
- **Interpretation:** higher distance and higher anomaly_score indicate stronger device drift.

### Temporal Profile Drift (Device + Network)
For each identity (device_id and optional user_id), build profile vectors per temporal segment:
- **global**
- **weekday/weekend**
- **time-of-day buckets** (e.g., 6 buckets: 0-4, 4-8, 8-12, 12-16, 16-20, 20-24)
- **rolling 7d**
- **rolling 30d**

Drift is computed by comparing the current 256D fused vector to each profile vector. Profile drift scores are stored alongside component distances and sample coverage.

### Vector Quality Requirements (Behavioral Biometrics Readiness)
Vectors must pass quality gates before they can be used for biometric matching or profile drift:
- **Signal coverage:** stable + semi-stable coverage >= 0.80; missing_signal_ratio <= 0.20.
- **Probe integrity:** WebGL/canvas/audio probes present or explicitly marked missing with reason.
- **Entropy bounds:** stable group entropy within expected range (not uniform or fully random).
- **Locale integrity:** language list present and consistent with primary language.
- **Network sufficiency:** resource timing count >= 10 (if resource timing enabled).
- **Minimum samples:** require >= 2 sessions for profile creation; >= 5 for profile drift scoring.
- **Quality score:** store per-vector `quality_score` (0-1) and block from matching if < 0.7.
- **Cluster eligibility:** vectors with quality_score < 0.7 are excluded from clustering.
- **Profile eligibility:** profiles require average quality_score >= 0.8 and sample_count >= 5.
- **Stability gates:** only update stable baselines if stable-group drift <= 0.15.

### Clustering Strategy (SQL-First)
Clusters must be stored in dedicated tables for each vector family (device, network, fused).
- **Algorithm (initial):** batch k-means with deterministic seeding; HDBSCAN optional later.
- **Cadence:** nightly batch job + on-demand rebuild per org.
- **Outputs:** cluster centroid vector, cluster radius, sample_count, quality_score.
- **Assignments:** each vector stores cluster_id and distance-to-centroid.
- **Quality:** clusters with sample_count < 20 or radius > threshold are marked low confidence.

### Components Affected
- **backend/api/features/_21_device_alpha:** ingestion source for device telemetry.
- **backend/api/features/_22_network_alpha:** ingestion source for network telemetry.
- **backend/api/features/_26_telemetry_batches:** optional alternate source.
- **backend/api/core:** add device vectorization, drift scoring, and Qdrant client modules.

### Data Model Changes
```
Table: device_features
- id (int, pk)
- org_id (int)
- workspace_id (int)
- device_id (str)
- batch_id (int)
- feature_version (str)
- features_json (json)
- created_at (ts)

Table: device_vectors
- id (int, pk)
- org_id (int)
- workspace_id (int)
- device_id (str)
- user_id (int | null)
- model_version (str)
- feature_version (str)
- vector_dim (int)
- vector (blob/json)
- qdrant_id (str)
- quality_score (float)
- coverage_json (json)
- cluster_id (int | null)
- cluster_distance (float | null)
- created_at (ts)

Table: network_vectors
- id (int, pk)
- org_id (int)
- workspace_id (int)
- device_id (str)
- user_id (int | null)
- model_version (str)
- feature_version (str)
- vector_dim (int)
- vector (blob/json)
- qdrant_id (str)
- quality_score (float)
- coverage_json (json)
- cluster_id (int | null)
- cluster_distance (float | null)
- created_at (ts)

Table: fused_identity_vectors
- id (int, pk)
- org_id (int)
- workspace_id (int)
- device_id (str)
- user_id (int | null)
- model_version (str)
- vector_dim (int) # 256
- vector (blob/json)
- qdrant_id (str)
- quality_score (float)
- coverage_json (json)
- cluster_id (int | null)
- cluster_distance (float | null)
- created_at (ts)

Table: device_drift_scores
- id (int, pk)
- org_id (int)
- workspace_id (int)
- device_id (str)
- user_id (int | null)
- model_version (str)
- score (float)
- components_json (json)
- created_at (ts)

Table: network_drift_scores
- id (int, pk)
- org_id (int)
- workspace_id (int)
- device_id (str)
- user_id (int | null)
- model_version (str)
- score (float)
- components_json (json)
- created_at (ts)

Table: temporal_profile_vectors
- id (int, pk)
- org_id (int)
- workspace_id (int)
- device_id (str)
- user_id (int | null)
- profile_type (str) # global | weekday | weekend | tod_bucket | rolling_7d | rolling_30d
- profile_key (str | null) # e.g., tod_0_4
- model_version (str)
- vector_dim (int) # 256
- vector (blob/json)
- sample_count (int)
- quality_score (float)
- window_start (ts)
- window_end (ts)
- created_at (ts)

Table: temporal_profile_drift_scores
- id (int, pk)
- org_id (int)
- workspace_id (int)
- device_id (str)
- user_id (int | null)
- profile_type (str)
- profile_key (str | null)
- model_version (str)
- score (float)
- components_json (json)
- created_at (ts)

Table: device_vector_clusters
- id (int, pk)
- org_id (int)
- workspace_id (int)
- model_version (str)
- vector_dim (int) # 128
- centroid_vector (blob/json)
- radius (float)
- sample_count (int)
- quality_score (float)
- created_at (ts)

Table: network_vector_clusters
- id (int, pk)
- org_id (int)
- workspace_id (int)
- model_version (str)
- vector_dim (int) # 128
- centroid_vector (blob/json)
- radius (float)
- sample_count (int)
- quality_score (float)
- created_at (ts)

Table: fused_vector_clusters
- id (int, pk)
- org_id (int)
- workspace_id (int)
- model_version (str)
- vector_dim (int) # 256
- centroid_vector (blob/json)
- radius (float)
- sample_count (int)
- quality_score (float)
- created_at (ts)
```

### API Changes
```
POST /v1/device-vectors/compute
- Input: { payload | batch_id, org_id, workspace_id }
- Output: { vector_id, drift_score_id, score, components }

POST /v1/network-vectors/compute
- Input: { payload | batch_id, org_id, workspace_id }
- Output: { vector_id, drift_score_id, score, components }

POST /v1/profile-vectors/compute
- Input: { device_id, user_id?, org_id, workspace_id, profile_type }
- Output: { profile_vector_id, quality_score }

POST /v1/clusters/rebuild
- Input: { org_id, workspace_id, vector_type, model_version }
- Output: { cluster_count, updated_at }

GET /v1/device-drift/{device_id}
- Output: { latest_score, components, baselines }

GET /v1/profile-drift/{device_id}
- Output: { latest_scores, components, profiles }
```

### Dependencies
- SQLite for all vector/profile/cluster storage (current).
- Qdrant vector database (cosine similarity, filtered search) (future).
- Background job queue for async processing.
- Feature version registry for hashing/scaling parameters.
- Postgres for scale-out storage (future).

---

## Integration Points

**Integration: Device Alpha Storage**
- Interaction Type: Depends on
- Changes Required: enqueue vectorization job after payload persistence
- Impact Assessment: Medium
- Backward Compatibility: Additive

**Integration: Device Telemetry Web SDK**
- Interaction Type: Depends on
- Changes Required: ensure signals align with catalog; missing reasons reported
- Impact Assessment: Medium
- Backward Compatibility: Additive

**Integration: Network Telemetry Web SDK**
- Interaction Type: Depends on
- Changes Required: ensure network_alpha signals align with catalog; resource timing summaries available
- Impact Assessment: Medium
- Backward Compatibility: Additive

---

## Edge Cases & Error Scenarios

### Edge Cases
1. **Sparse signals**
   - **Scenario:** privacy-focused browser blocks WebGL/audio/pixel probes.
   - **Expected Behavior:** vector still generated with missing masks.
   - **Handling:** drift score weights reduced for missing groups.

2. **Rapid updates**
   - **Scenario:** device updates OS/browser within 24 hours.
   - **Expected Behavior:** drift spike but stabilized after rolling window update.
   - **Handling:** require two consecutive anomalous sessions before flagging.

3. **Multi-monitor changes**
   - **Scenario:** user plugs external display; screen metrics change.
   - **Expected Behavior:** moderate drift but not full anomaly.
   - **Handling:** screen group weight reduced if other groups stable.

### Error Scenarios
1. **Qdrant unavailable**
   - **Trigger:** connection timeout or 5xx.
   - **User Impact:** drift score delayed.
   - **Error Message:** "Vector store unavailable. Drift scoring deferred."
   - **Recovery:** retry and queue for later processing.

2. **Invalid payload**
   - **Trigger:** missing required fields or malformed schema.
   - **User Impact:** payload rejected.
   - **Error Message:** "Invalid device telemetry payload."
   - **Recovery:** respond 400 and log schema errors.

### Validation Rules
- Minimum signals required for scoring: at least 2 of 3 core groups (GPU/pixel, screen, CPU/memory).
- Missing-signal ratio > 0.6 forces score to "low_confidence".
- Categorical hashing uses fixed seed and versioned buckets.

### Boundary Conditions
- Empty payload: skip vectorization and return "insufficient_data".
- All signals missing: return "missing_signals".

---

## Test Cases

### Unit Tests
- [ ] Test hashing is stable for identical categorical inputs.
- [ ] Test outlier capping for network/storage values.
- [ ] Test embedding vector is exactly 128 dims.
- [ ] Test missing mask reduces group weights.

### Integration Tests
- [ ] Test device_alpha -> vector -> drift score pipeline.
- [ ] Test SQL backup and Qdrant upsert per vector.
- [ ] Test 7d/30d baselines update only when thresholds met.

### E2E Tests
- [ ] Happy path: stable device produces low drift score.
- [ ] Error path: Qdrant down defers scoring.
- [ ] Edge case: missing WebGL/audio still yields vector.

### Performance Tests
- [ ] Vectorization P95 <= 5 ms per payload.
- [ ] Qdrant query P95 <= 15 ms.

### Security Tests
- [ ] Verify no raw device IDs or PII are stored.
- [ ] Verify drift endpoints require org/workspace auth.

---

## Security & Privacy

- Store only derived features and vectors (no raw pixel grids by default).
- Respect consent gating; skip processing when consent denied.

---

## Monitoring & Observability

### Metrics to Track
- Vectorization latency (P50/P95)
- Drift score distribution and false positive rate
- Missing signal ratios per browser

### Alerts
- Drift scoring error rate > 1% over 5 minutes
- Qdrant availability < 99.5% over 15 minutes

---

## Rollout Plan

### Phases
1. **Phase 1:** Shadow mode vectorization + drift scoring (no enforcement).
2. **Phase 2:** Enable alerts for high drift scores.
3. **Phase 3:** Rollout to all orgs with configurable thresholds.

### Feature Flags
- `device_vectorization_enabled`
- `device_drift_scoring_enabled`

---

## Open Questions

- [ ] Should vector dimension be 128 or 256 for device telemetry?
- [ ] What are the initial weights for stable/semi/volatile groups?
- [ ] Should pixel hotspots be stored in features_json for audit?

---

## References

- `docs/device-telemetry-signal-catalog.md`
- `docs/device-telemetry-matching.md`
- `docs/device-telemetry-web-sdk.md`
- `docs/device-telemetry-hardware-signals.md`
