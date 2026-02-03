# Behavioral Anomaly Scoring Deep Dive

**Status:** Draft  
**Owner:** kbio Engineering Team  
**Created:** 2026-02-01  
**Last Updated:** 2026-02-01

---

## Purpose

Provide a consolidated, AI-focused deep dive of all behavioral anomaly and drift scores for:
- keyboard vectors
- mouse/touch vectors
- temporal profiles and clusters
- direct session/pulse scoring
- ensemble fusion

This document summarizes expected scoring outputs defined across:
- `features/keyboard-vectorization-and-scoring.md`
- `features/mouse-vectorization-and-scoring.md`
- `features/behavioral-ensemble-scoring.md`

---

## Vector Granularity (Session + Pulse)

**Requirement:** each **session** and each **session pulse** is treated as a distinct vectorizable unit.

Practical implications:
- Keyboard already supports `session_pulse` in its vector schema.
- Mouse vectors should be generated per pulse whenever pulse-level telemetry is present.
- Profiles (global, day-type, time-of-day, 7d/30d) are updated from eligible vectors (session or pulse) after min-event and quality checks.

If no mouse data is present for a session/pulse:
- Do not fabricate a mouse vector.
- Continue keyboard-only scoring and adjust ensemble weights/confidence.

---

## Modality Pipelines

### Keyboard
- Input: cleaned keystroke events and timing tuples.
- Output: 256D vector + per-session feature diagnostics.
- Profiles: global, weekday/weekend, time-of-day, rolling 7d/30d.
- Temporal clusters: updated over rolling windows (7d/30d).

### Mouse/Touch
- Input: gesture tuples from mouse/touch telemetry.
- Output: 256D vector + per-session feature diagnostics.
- Profiles: global, weekday/weekend, time-of-day, rolling 7d/30d.
- Temporal clusters: updated over rolling windows (7d/30d).

---

## Anomaly Scores (Per-Modality)

All distances use cosine distance:

```text
distance = 1 - cosine_similarity(session_vector, profile_vector)
```

### Keyboard Distance Components
- `d_k_global`
- `d_k_day` (weekday/weekend)
- `d_k_time` (morning/afternoon/evening/night)
- `d_k_7d`
- `d_k_30d`

### Mouse Distance Components
- `d_m_global`
- `d_m_day`
- `d_m_time`
- `d_m_7d`
- `d_m_30d`

### Per-Modality Composite

```text
k_score = w_g*d_k_global + w_d*d_k_day + w_t*d_k_time + w_7*d_k_7d + w_30*d_k_30d
m_score = w_g*d_m_global + w_d*d_m_day + w_t*d_m_time + w_7*d_m_7d + w_30*d_m_30d
```

### Normalized Anomaly Score (0-100)

```text
anomaly_score = 100 * sigmoid((score_raw - threshold) / scale)
```

---

## Drift and Consistency Scores

Per `features/*-vectorization-and-scoring.md`, drift/consistency metrics are tracked for each profile:

- **drift_slope**: change in distance or centroid over time window.
- **stability_index**: low variance implies stability; high variance implies drift.
- **variance_vs_baseline**: deviation from historical baseline.

These are **not** part of the primary anomaly score but are emitted as components for audit, tuning,
and potential penalties in downstream policies.

---

## Temporal Cluster Scores

Temporal clustering is maintained over rolling windows (7d/30d) to detect sudden shifts in behavior.
Expected scores/components include:

- `cluster_id` (assigned cluster for this session/pulse)
- `cluster_distance` (distance to nearest cluster centroid)
- `cluster_switch` (boolean: cluster changed from last session)
- `cluster_entropy` (distribution spread of cluster assignments over window)

These values are stored in `components_json` for audit and optional risk penalties.

---

## Direct Session/Pulse Scores

Direct session scores compare the current vector to:
- the immediately previous session vector (same modality)
- the rolling median of the last N sessions (same modality)

Expected components:
- `d_k_prev_session`, `d_m_prev_session`
- `d_k_recent_median`, `d_m_recent_median`

These scores are useful for detecting abrupt, single-session shifts even when long-term profiles
are stable.

---

## Ensemble Fusion (Keyboard + Mouse)

From `features/behavioral-ensemble-scoring.md`:

```text
# modality availability flags
k = 1 if keyboard present else 0
m = 1 if mouse present else 0

# base weights
Wk = 0.55
Wm = 0.45

# normalized weights
Wk_eff = Wk / (Wk*k + Wm*m)
Wm_eff = Wm / (Wk*k + Wm*m)

# per-modality composite
k_score = w_g*d_k_global + w_d*d_k_day + w_t*d_k_time + w_7*d_k_7d + w_30*d_k_30d
m_score = w_g*d_m_global + w_d*d_m_day + w_t*d_m_time + w_7*d_m_7d + w_30*d_m_30d

# ensemble raw
score_raw = Wk_eff*k_score + Wm_eff*m_score

# final 0-100
anomaly_score = 100 * sigmoid((score_raw - threshold) / scale)
```

### Ensemble Confidence
- **1.0** if both modalities present.
- **0.7** if only one modality present.
- **0.5** if only one temporal profile is available.

---

## Missing Mouse Data Handling

If mouse telemetry is missing for a session/pulse:

- Skip mouse vectorization for that unit.
- Set `m = 0` in ensemble fusion.
- Recompute weights to use keyboard only.
- Emit `confidence = 0.7` for ensemble score.
- Store `mouse_vector_id = null` in ensemble score table.

The same logic applies symmetrically for missing keyboard data.

---

## Learning Phase (Baseline Warmup)

**Requirement:** The first **5 sessions** for a user are treated as a learning phase.

Behavior:
- No AI anomaly score is returned during learning.
- Sessions **and their pulses** are still vectorized and stored.
- These initial vectors seed baseline profiles, temporal clusters, and drift stats.

Suggested response pattern:
```json
{
  "status": "learning",
  "confidence": 0.0,
  "score": null,
  "components": {
    "learning_sessions_remaining": 2,
    "baseline_seeded": true
  }
}
```

After the 5th session (including its pulses), scoring is enabled for subsequent sessions.

---

## Component Output (Recommended Schema)

Example `components_json` structure for a single ensemble score:

```json
{
  "k": {
    "vector_id": 123,
    "d_global": 0.12,
    "d_day": 0.08,
    "d_time": 0.14,
    "d_7d": 0.11,
    "d_30d": 0.09,
    "score": 0.11,
    "drift_slope": 0.03,
    "stability_index": 0.92,
    "cluster_distance": 0.07,
    "d_prev_session": 0.18
  },
  "m": {
    "vector_id": null,
    "missing": true
  },
  "ensemble": {
    "Wk_eff": 1.0,
    "Wm_eff": 0.0,
    "score_raw": 0.11,
    "anomaly_score": 42.6,
    "confidence": 0.7
  }
}
```

---

## Where These Scores Live

- `keyboard_scores` (planned) and `mouse_scores` (planned) store per-modality scores.
- `behavioral_ensemble_scores` stores the combined score and components.

See `features/behavioral-ensemble-scoring.md` for the target schema.

---

## Notes / Open Questions

- Confirm mouse vector storage should include `session_pulse` (parallel to keyboard).
- Confirm whether direct-session distances should be part of the primary anomaly score
  or remain informational components.
- Define cluster algorithm (k-means vs hierarchical) and update cadence.
