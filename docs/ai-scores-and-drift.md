# AI Scores and Drift (Current vs Planned)

This document lists all AI-related scores and drift distances in the backend,
and clarifies which are implemented today versus planned/spec-only.

## Quick Summary (Plain English)

- **Today** we return **rule-based bot scores** (keyboard, mouse, device+network)
  plus **behavior scores** from embedding distances, and persist an AI score
  summary for each session.
- **Embeddings** now produce vectors stored in **Postgres + Qdrant** with
  metadata filters (org/workspace/user).
- **Overall score** is computed as the max of the six scores, plus an
  **anomaly level** (low/medium/high).

---

## Definitions

- **Score**: a 0–100 value (higher = more anomaly/bot risk).
- **Distance**: cosine distance between vectors (0–1). Higher = more drift.
- **Global / atemporal**: non-temporal profile (no day/time window).
- **Temporal profiles**: day-type, time-of-day, rolling 7d/30d.

---

## Implemented Today (Code)

### 1) Keyboard bot score (rule-based)
- **What**: `score` (0–100), `confidence`, rule flags.
- **Where**: `backend/api/features/_28_keyboard_bot_detection/_03_scoring.py`
- **Notes**: Uses event/timing rules, **not embeddings**.

### 2) Mouse bot score (rule-based)
- **What**: `score` (0–100), `confidence`, rule flags.
- **Where**: `backend/api/features/_29_mouse_bot_detection/_03_scoring.py`
- **Notes**: Uses gesture rules, **not embeddings**.

### 3) Device + network bot score (rule-based)
- **What**: `score` (0–100), `confidence`, rule flags.
- **Where**: `backend/api/features/_30_bot_detection_call/_03_device_network_scoring.py`
- **Notes**: Drift rules exist but no embedding drift input wired.

### Historical trust updates (gated)
- **History meta updates** only for successful sessions:
  - First 5 sessions always update.
  - After 5 sessions, only when overall anomaly is **low**.

### Revalidate API (OTP/MFA)
- `POST /v1/sdk/decision/revalidate`
- Forces vector creation + profile updates + history updates for a session.

### 4) AI score summary (six scores + overall)
- **What**: six 0–100 scores + overall 0–100 + 0–1 + anomaly level
- **Where**: `backend/api/features/_34_ai_scores/_02_service.py`
- **Stored**: `ai_score_summaries` table
- **Extras**: Qdrant neighbor list per modality (top-K)

---

## Embedding Outputs (Current)

### Keyboard vectorization
- **Outputs**:
  - `vector` (128/256)
  - `quality.score` (0–1)
  - profile + cluster **distances** (used for behavior score)
- **Where**:
  - `backend/api/features/_32_keyboard_vectorization/_03_vectorize.py`
  - `backend/api/features/_32_keyboard_vectorization/_02_service.py`
  - `backend/api/db/models/_38_keyboard_vector_cluster_assignment.py`
- **Status**: Behavior score now computed from profile/cluster distances.
- **Profile/cluster updates**: only on successful sessions.
  - First 5 sessions always update.
  - After 5 sessions, only when overall anomaly is **low**.

### Mouse vectorization
- **Outputs**:
  - `vector` (128/256)
  - **profile distance** + cluster **distance**
- **Where**:
  - `backend/api/core/_30_mouse_vectorization.py` (distance helpers)
  - `backend/api/features/_32_mouse_vectors/_02_service.py`
  - `backend/api/db/models/_35_mouse_vector_cluster_assignment.py`
- **Status**: Behavior score now computed from profile/cluster distances.
- **Profile/cluster updates**: only on successful sessions.
  - First 5 sessions always update.
  - After 5 sessions, only when overall anomaly is **low**.

---

## Planned / Spec-Only (Not Implemented Yet)

### Keyboard/mouse deep scoring improvements
- **Spec**: `features/keyboard-vectorization-and-scoring.md`
- **Spec**: `features/mouse-vectorization-and-scoring.md`
- **Goal**: richer temporal profiles (7d/30d) and calibrated scoring.

### Device + network drift score (embedding-based)
- **Spec**: `features/device-vectorization-and-drift-scoring.md`
- **Goal**: Drift scores for device, network, and fused vectors.

### Behavioral ensemble refinements
- **Spec**: `features/behavioral-ensemble-scoring.md`
- **Goal**: temporal-profile fusion + calibrated confidence.

---

## “Atemporal” Score (Clarification)

There is no explicit “atemporal score” in code today. The closest concept is
the **global profile** (non-temporal) used for distances in planned scoring.

---

## High / Medium / Low Labels (Behavior Risk)

Now returned via `anomaly_level` using defaults:
- **0–39** Low, **40–69** Medium, **70–100** High

---

## Qdrant Collection (Single Store)

- **Collection**: `kbio_vectors` (configurable via `QDRANT_COLLECTION`)
- **Config**: `QDRANT_URL`, `QDRANT_API_KEY`, `QDRANT_ENABLED`
- **Vector size**: 256
- **Payload filters**: `org_id`, `workspace_id`, `user_id`, `vector_type`,
  `session_id`, `session_pulse`, `model_version`, `feature_version`
- **Where**: `backend/api/core/_40_qdrant.py`
- **Init script**: `python -m backend.scripts.qdrant_init`
- **Sanity check**: `python -m backend.scripts.qdrant_sanity_check`

### Qdrant Admin API
- `POST /v1/qdrant/ensure-collection` (body: `{"vector_dim":256}`)
- `GET /v1/qdrant/health`
- `POST /v1/qdrant/users/{user_id}/delete` (body: `{org_id, workspace_id, vector_type?}`)
- `POST /v1/qdrant/users/{user_id}/rehydrate` (body: `{org_id, workspace_id, vector_type?}`)
- **Header (optional)**: `X-Admin-Key` if `ADMIN_API_KEY` is set

---

## Database Migration

If you already have a database, apply:
- `backend/sql/01_add_ai_score_summaries.sql`

You can also use:
- `python -m backend.scripts.run_migrations`

---

## Retention Pruning

Run:
- `python -m backend.scripts.prune_data`

Env options:
- `PRUNE_ENABLED=true` (required; default false)
- `RETENTION_DAYS` (default 30)
- `PRUNE_TABLES` (default ai_score_summaries,sdk_outputs,keyboard_vectors,mouse_vectors)
- `PRUNE_QDRANT=true` (optional, deletes points by `created_at` filter)
