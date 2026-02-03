"""AI score aggregation and persistence."""

from __future__ import annotations

from dataclasses import dataclass
import math
import logging

from sqlalchemy import select
from sqlalchemy.orm import Session

from ...core._00_settings import settings
from ...core._40_qdrant import build_filter, get_qdrant_client
from ...core._30_mouse_vectorization import cosine_distance, unpack_vector
from ...db.models import (
    AiScoreSummary,
    KeyboardVector,
    KeyboardVectorCluster,
    KeyboardVectorProfile,
    MouseVector,
    MouseVectorCluster,
    MouseVectorProfile,
)

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class AiScoreConfig:
    """Scoring weights and thresholds."""

    profile_weight: float = 0.6
    cluster_weight: float = 0.4
    score_threshold: float = 0.35
    score_scale: float = 0.15
    ensemble_keyboard_weight: float = 0.55
    ensemble_mouse_weight: float = 0.45
    low_max: float = 39.0
    medium_max: float = 69.0
    neighbors_k: int = 5


def compute_ai_scores(
    db: Session,
    *,
    session_id: str,
    session_pulse: int | None,
    org_id: str,
    workspace_id: str,
    user_id: int,
    keyboard_vector_id: int | None,
    mouse_vector_id: int | None,
    keyboard_vector: object | None = None,
    mouse_vector: object | None = None,
    include_neighbors: bool = True,
    keyboard_bot_score: float,
    mouse_bot_score: float,
    device_network_bot_score: float,
    config: AiScoreConfig | None = None,
) -> dict:
    """Compute six AI scores + overall + anomaly level."""

    if config is None:
        config = AiScoreConfig()

    keyboard_profile_distance = None
    keyboard_cluster_distance = None
    keyboard_behavior_score = 0.0
    keyboard_behavior_confidence = 0.2
    keyboard_neighbors: list[dict] = []

    resolved_keyboard = None
    if keyboard_vector_id is not None:
        resolved_keyboard = db.get(KeyboardVector, keyboard_vector_id)
    elif keyboard_vector is not None:
        resolved_keyboard = keyboard_vector
    if resolved_keyboard:
        keyboard_profile_distance = _keyboard_profile_distance(db, resolved_keyboard)
        keyboard_cluster_distance = _keyboard_cluster_distance(db, resolved_keyboard)
        keyboard_behavior_score, keyboard_behavior_confidence = _combine_behavior_scores(
            keyboard_profile_distance,
            keyboard_cluster_distance,
            config,
        )
        if include_neighbors:
            keyboard_neighbors = _qdrant_neighbors(
                resolved_keyboard.vector_json or [],
                org_id,
                workspace_id,
                resolved_keyboard.user_id,
                "keyboard",
                config.neighbors_k,
            )

    mouse_profile_distance = None
    mouse_cluster_distance = None
    mouse_behavior_score = 0.0
    mouse_behavior_confidence = 0.2
    mouse_neighbors: list[dict] = []

    resolved_mouse = None
    if mouse_vector_id is not None:
        resolved_mouse = db.get(MouseVector, mouse_vector_id)
    elif mouse_vector is not None:
        resolved_mouse = mouse_vector
    if resolved_mouse:
        mouse_profile_distance = _mouse_profile_distance(db, resolved_mouse)
        mouse_cluster_distance = _mouse_cluster_distance(db, resolved_mouse)
        mouse_behavior_score, mouse_behavior_confidence = _combine_behavior_scores(
            mouse_profile_distance,
            mouse_cluster_distance,
            config,
        )
        if include_neighbors:
            mouse_neighbors = _qdrant_neighbors(
                unpack_vector(resolved_mouse.vector),
                org_id,
                workspace_id,
                resolved_mouse.user_id,
                "mouse",
                config.neighbors_k,
            )

    ensemble_score, ensemble_confidence = _ensemble_score(
        keyboard_behavior_score if (keyboard_vector_id or resolved_keyboard) else None,
        mouse_behavior_score if (mouse_vector_id or resolved_mouse) else None,
        config,
    )
    behavioral_anomaly_score_100 = float(ensemble_score)
    behavioral_anomaly_level = _anomaly_level(behavioral_anomaly_score_100, config)

    overall_score_100 = max(
        keyboard_bot_score,
        mouse_bot_score,
        device_network_bot_score,
        keyboard_behavior_score,
        mouse_behavior_score,
        ensemble_score,
    )
    overall_score = max(0.0, min(1.0, overall_score_100 / 100.0))
    anomaly_level = _anomaly_level(overall_score_100, config)

    return {
        "keyboard_bot_score": float(keyboard_bot_score or 0.0),
        "mouse_bot_score": float(mouse_bot_score or 0.0),
        "device_network_bot_score": float(device_network_bot_score or 0.0),
        "keyboard_behavior_score": float(keyboard_behavior_score),
        "mouse_behavior_score": float(mouse_behavior_score),
        "behavioral_ensemble_score": float(ensemble_score),
        "behavioral_anomaly_score_100": behavioral_anomaly_score_100,
        "behavioral_anomaly_level": behavioral_anomaly_level,
        "overall_score_100": float(overall_score_100),
        "overall_score": float(overall_score),
        "anomaly_level": anomaly_level,
        "components": {
            "keyboard_profile_distance": keyboard_profile_distance,
            "keyboard_cluster_distance": keyboard_cluster_distance,
            "mouse_profile_distance": mouse_profile_distance,
            "mouse_cluster_distance": mouse_cluster_distance,
            "keyboard_behavior_confidence": keyboard_behavior_confidence,
            "mouse_behavior_confidence": mouse_behavior_confidence,
            "ensemble_confidence": ensemble_confidence,
            "keyboard_neighbors": keyboard_neighbors,
            "mouse_neighbors": mouse_neighbors,
        },
        "context": {
            "session_id": session_id,
            "session_pulse": session_pulse,
            "org_id": org_id,
            "workspace_id": workspace_id,
            "user_id": user_id,
        },
    }


def persist_ai_scores(
    db: Session,
    *,
    session_id: str,
    session_pulse: int | None,
    org_id: str,
    workspace_id: str,
    user_id: int,
    scores: dict,
) -> int:
    """Persist AI scores and return the record id."""

    record = AiScoreSummary(
        session_id=session_id,
        session_pulse=session_pulse,
        keyboard_bot_score=scores["keyboard_bot_score"],
        mouse_bot_score=scores["mouse_bot_score"],
        device_network_bot_score=scores["device_network_bot_score"],
        keyboard_behavior_score=scores["keyboard_behavior_score"],
        mouse_behavior_score=scores["mouse_behavior_score"],
        behavioral_ensemble_score=scores["behavioral_ensemble_score"],
        overall_score_100=scores["overall_score_100"],
        overall_score=scores["overall_score"],
        anomaly_level=scores["anomaly_level"],
        components_json=scores.get("components", {}),
        org_id=org_id,
        workspace_id=workspace_id,
        user_id=user_id,
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    logger.info(
        "ai_scores stored id=%s session_id=%s pulse=%s anomaly=%s overall_score_100=%.2f",
        record.id,
        session_id,
        session_pulse,
        record.anomaly_level,
        float(record.overall_score_100 or 0.0),
    )
    return record.id


def _combine_behavior_scores(
    profile_distance: float | None,
    cluster_distance: float | None,
    config: AiScoreConfig,
) -> tuple[float, float]:
    scores = []
    weights = []
    if profile_distance is not None:
        scores.append(_distance_to_score(profile_distance, config))
        weights.append(config.profile_weight)
    if cluster_distance is not None:
        scores.append(_distance_to_score(cluster_distance, config))
        weights.append(config.cluster_weight)
    if not scores:
        return 0.0, 0.2
    weight_sum = sum(weights) if sum(weights) > 0 else 1.0
    combined = sum(score * weight for score, weight in zip(scores, weights)) / weight_sum
    confidence = 1.0 if len(scores) == 2 else 0.7
    return float(combined), confidence


def _ensemble_score(
    keyboard_score: float | None,
    mouse_score: float | None,
    config: AiScoreConfig,
) -> tuple[float, float]:
    if keyboard_score is None and mouse_score is None:
        return 0.0, 0.2
    if keyboard_score is None:
        return float(mouse_score or 0.0), 0.7
    if mouse_score is None:
        return float(keyboard_score or 0.0), 0.7
    denom = config.ensemble_keyboard_weight + config.ensemble_mouse_weight
    if denom <= 0:
        denom = 1.0
    combined = (
        config.ensemble_keyboard_weight * keyboard_score
        + config.ensemble_mouse_weight * mouse_score
    ) / denom
    return float(combined), 1.0


def _distance_to_score(distance: float, config: AiScoreConfig) -> float:
    value = _sigmoid((distance - config.score_threshold) / config.score_scale)
    return float(100.0 * value)


def _sigmoid(value: float) -> float:
    return 1.0 / (1.0 + math.exp(-value))


def _anomaly_level(score_100: float, config: AiScoreConfig) -> str:
    if score_100 <= config.low_max:
        return "low"
    if score_100 <= config.medium_max:
        return "medium"
    return "high"


def _keyboard_profile_distance(
    db: Session,
    vector: KeyboardVector,
) -> float | None:
    if vector.user_id is None:
        return None
    profile = db.execute(
        select(KeyboardVectorProfile).where(
            KeyboardVectorProfile.org_id == vector.org_id,
            KeyboardVectorProfile.workspace_id == vector.workspace_id,
            KeyboardVectorProfile.user_id == vector.user_id,
            KeyboardVectorProfile.profile_scope == "global",
            KeyboardVectorProfile.day_type.is_(None),
            KeyboardVectorProfile.time_bucket.is_(None),
            KeyboardVectorProfile.model_version == vector.model_version,
            KeyboardVectorProfile.feature_version == vector.feature_version,
            KeyboardVectorProfile.vector_dim == vector.vector_dim,
        )
    ).scalar_one_or_none()
    if not profile:
        return None
    return _cosine_distance(profile.vector_json or [], vector.vector_json or [])


def _keyboard_cluster_distance(
    db: Session,
    vector: KeyboardVector,
) -> float | None:
    clusters = db.execute(
        select(KeyboardVectorCluster).where(
            KeyboardVectorCluster.org_id == vector.org_id,
            KeyboardVectorCluster.workspace_id == vector.workspace_id,
            KeyboardVectorCluster.user_id == vector.user_id,
            KeyboardVectorCluster.profile_scope == "global",
            KeyboardVectorCluster.day_type.is_(None),
            KeyboardVectorCluster.time_bucket.is_(None),
            KeyboardVectorCluster.model_version == vector.model_version,
            KeyboardVectorCluster.feature_version == vector.feature_version,
            KeyboardVectorCluster.vector_dim == vector.vector_dim,
            KeyboardVectorCluster.active.is_(True),
        )
    ).scalars()
    best_distance = None
    for cluster in clusters:
        distance = _cosine_distance(cluster.centroid_json or [], vector.vector_json or [])
        if distance is None:
            continue
        if best_distance is None or distance < best_distance:
            best_distance = distance
    return best_distance


def _mouse_profile_distance(
    db: Session,
    vector: MouseVector,
) -> float | None:
    profile = db.execute(
        select(MouseVectorProfile).where(
            MouseVectorProfile.org_id == vector.org_id,
            MouseVectorProfile.workspace_id == vector.workspace_id,
            MouseVectorProfile.user_id == vector.user_id,
            MouseVectorProfile.profile_scope == "global",
            MouseVectorProfile.day_type.is_(None),
            MouseVectorProfile.time_bucket.is_(None),
            MouseVectorProfile.model_version == vector.model_version,
            MouseVectorProfile.feature_version == vector.feature_version,
            MouseVectorProfile.vector_dim == vector.vector_dim,
        )
    ).scalar_one_or_none()
    if not profile:
        return None
    return cosine_distance(
        unpack_vector(profile.vector),
        unpack_vector(vector.vector),
    )


def _mouse_cluster_distance(
    db: Session,
    vector: MouseVector,
) -> float | None:
    clusters = db.execute(
        select(MouseVectorCluster).where(
            MouseVectorCluster.org_id == vector.org_id,
            MouseVectorCluster.workspace_id == vector.workspace_id,
            MouseVectorCluster.user_id == vector.user_id,
            MouseVectorCluster.profile_scope == "global",
            MouseVectorCluster.day_type.is_(None),
            MouseVectorCluster.time_bucket.is_(None),
            MouseVectorCluster.model_version == vector.model_version,
            MouseVectorCluster.feature_version == vector.feature_version,
            MouseVectorCluster.vector_dim == vector.vector_dim,
            MouseVectorCluster.active.is_(True),
        )
    ).scalars()
    best_distance = None
    for cluster in clusters:
        distance = cosine_distance(
            unpack_vector(cluster.centroid),
            unpack_vector(vector.vector),
        )
        if best_distance is None or distance < best_distance:
            best_distance = distance
    return best_distance


def _qdrant_neighbors(
    vector: list[float],
    org_id: str,
    workspace_id: str,
    user_id: int | None,
    vector_type: str,
    limit: int,
) -> list[dict]:
    if not vector or limit <= 0:
        return []
    client = get_qdrant_client(settings)
    if client is None:
        return []
    qfilter = build_filter(
        org_id=org_id,
        workspace_id=workspace_id,
        user_id=user_id,
        vector_type=vector_type,
    )
    try:
        results = client.search(
            collection_name=settings.qdrant_collection,
            query_vector=vector,
            query_filter=qfilter,
            limit=limit,
            with_payload=False,
        )
    except Exception:
        return []
    neighbors = []
    for item in results or []:
        neighbors.append({"id": str(item.id), "score": float(item.score)})
    return neighbors


def _cosine_distance(a: list[float], b: list[float]) -> float | None:
    if not a or not b or len(a) != len(b):
        return None
    dot = sum(x * y for x, y in zip(a, b))
    return max(0.0, min(1.0, 1.0 - dot))
