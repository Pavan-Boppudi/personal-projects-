# Behavioral Ensemble Scoring: Keyboard + Mouse

**Status:** Draft
**Priority:** Critical
**Owner:** kbio Engineering Team
**Created:** 2026-02-01
**Last Updated:** 2026-02-01

---

## Overview

### Summary
Ensemble scoring service that combines keyboard and mouse behavioral vectors into a single, calibrated anomaly score. It merges per-modality distances with temporal profiles, handles missing modality data, and outputs an explainable composite score.

### Problem Statement
Keyboard and mouse signals capture different behavioral traits. Relying on a single modality increases false positives and false negatives. We need a unified ensemble score that adapts to missing data and highlights cross-modality drift.

### Goals
- Combine keyboard and mouse distances into a single anomaly score.
- Support temporal profiles (global, day-type, time-of-day, 7d, 30d) for each modality.
- Handle missing modalities (keyboard-only or mouse-only sessions) without inflating risk.
- Produce explainable component scores for audit and tuning.

### Non-Goals
- Client-side scoring.
- UI dashboarding.

---

## User Stories

### Primary User Story
**As a** security engineer,
**I want** a single ensemble behavioral score,
**So that** I can detect anomalous sessions using both keyboard and mouse signals.

### Additional User Stories
1. **As a** data scientist,
   **I want** per-modality component distances,
   **So that** I can tune weights and thresholds by org.

2. **As a** backend engineer,
   **I want** a deterministic scoring pipeline,
   **So that** scores are reproducible and auditable.

---

## Functional Requirements

### Core Functionality
1. **Ingest** keyboard and mouse vectors for a session.
2. **Fetch** profile vectors by modality and temporal segment.
3. **Compute** distances per modality (global, day-type, time-of-day, 7d, 30d).
4. **Fuse** distances into a composite anomaly score.
5. **Handle missing modalities** by reweighting available components.
6. **Persist** ensemble score with components for audit.

### User Flow
1. Session telemetry yields keyboard and/or mouse vectors.
2. Ensemble service loads per-modality profiles.
3. Distances are computed for each modality.
4. Distances are fused into an ensemble score.
5. Score is stored and returned to callers.

### Acceptance Criteria
- [ ] Ensemble score is computed when at least one modality is present.
- [ ] Missing modalities reduce confidence and adjust weights automatically.
- [ ] Output includes per-modality and per-profile distances.
- [ ] Final score is normalized to 0-100.
- [ ] First 5 sessions (and their pulses) are treated as learning; no AI score is returned.

---

## Technical Implementation

### Scoring Inputs
- Keyboard vectors (256D) from `keyboard_vectors`.
- Mouse vectors (256D) from `mouse_vectors`.
- Profiles: global, weekday/weekend, time-of-day, 7d, 30d for each modality.

### Distance Computation
- **Metric:** cosine distance (1 - cosine similarity).
- **Per-modality distances:**
  - `d_k_global`, `d_k_day`, `d_k_time`, `d_k_7d`, `d_k_30d`
  - `d_m_global`, `d_m_day`, `d_m_time`, `d_m_7d`, `d_m_30d`

### Ensemble Fusion
```text
# modality availability flags
k = 1 if keyboard present else 0
m = 1 if mouse present else 0

# base weights (tunable per org)
Wk = 0.55
Wm = 0.45

# normalize weights if a modality is missing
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

### Confidence Score
- **confidence = 1.0** when both modalities present.
- **confidence = 0.7** when only keyboard or mouse present.
- **confidence = 0.5** when only one temporal profile available.

### Data Model
```
Table: behavioral_ensemble_scores
- id (int, pk)
- org_id (int)
- workspace_id (int)
- user_id (int)
- session_id (str)
- keyboard_vector_id (int | null)
- mouse_vector_id (int | null)
- model_version (str)
- score (float)
- confidence (float)
- components_json (json)
- created_at (ts)
```

### API Changes
```
POST /v1/behavioral-ensemble/score
- Input: { keyboard_vector_id?, mouse_vector_id?, org_id, workspace_id }
- Output: { score, confidence, components }
```

---

## Edge Cases & Error Scenarios

### Edge Cases
1. **Keyboard-only session**
   - **Expected Behavior:** score computed from keyboard only; confidence reduced.

2. **Mouse-only session**
   - **Expected Behavior:** score computed from mouse only; confidence reduced.

3. **Sparse profiles**
   - **Expected Behavior:** missing profile distances are skipped; weights renormalized.

4. **Learning phase (first 5 sessions)**
   - **Expected Behavior:** vectors are stored and profiles seeded, but response status is `learning` and score is omitted.

### Error Scenarios
1. **Vector missing**
   - **Trigger:** vector id not found.
   - **Error Message:** "Vector not found for session."

2. **Qdrant unavailable**
   - **Trigger:** similarity lookup failure.
   - **Error Message:** "Similarity lookup unavailable."

---

## Test Cases

### Unit Tests
- [ ] Test weight renormalization with missing modalities.
- [ ] Test score bounds (0-100).
- [ ] Test confidence outputs.

### Integration Tests
- [ ] Test keyboard+mouse ensemble score pipeline.
- [ ] Test keyboard-only and mouse-only sessions.

---

## Monitoring & Observability

### Metrics
- Ensemble score latency
- Modality availability rate
- Confidence distribution

---

## Rollout Plan

### Phases
1. **Phase 1:** Shadow mode scoring (no enforcement).
2. **Phase 2:** Internal org thresholds.
3. **Phase 3:** Gradual rollout with org-specific tuning.

---

## References

- `features/keyboard-vectorization-and-scoring.md`
- `features/mouse-vectorization-and-scoring.md`
