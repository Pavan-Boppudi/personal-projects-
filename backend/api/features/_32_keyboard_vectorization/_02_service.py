"""Keyboard vectorization service layer."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timezone
import logging
from typing import Iterable
from time import perf_counter

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ...core._00_settings import settings
from ...core._40_qdrant import ensure_collection, get_qdrant_client, upsert_vector
from ...db.models import (
    KeyboardAlpha,
    KeyboardVector,
    KeyboardVectorCluster,
    KeyboardVectorClusterAssignment,
    KeyboardVectorProfile,
    Session as SessionRecord,
    TelemetryBatch,
)
from ._01_schemas import KeyboardVectorRequest
from ._03_vectorize import KeyboardVectorConfig, build_keyboard_vector

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class KeyboardProfileConfig:
    """Config for keyboard profile and clustering updates."""

    min_quality_score: float = 0.7
    cluster_count: int = 5
    new_cluster_distance: float = 0.35


def compute_keyboard_vector(
    db: Session,
    payload: KeyboardVectorRequest,
    *,
    defer_qdrant: bool = False,
    persist: bool = True,
    batches: list[TelemetryBatch] | None = None,
) -> dict:
    """Compute a keyboard behavioral vector and persist it."""

    perf_start = perf_counter()
    timings: dict[str, float] = {}
    meta: dict[str, object] = {
        "persist": persist,
        "defer_qdrant": defer_qdrant,
        "update_profiles": payload.update_profiles,
        "vector_dim": payload.vector_dim,
    }

    def mark(name: str, start: float) -> None:
        timings[name] = round((perf_counter() - start) * 1000, 2)

    keyboard_blocks = []
    load_blocks_start = perf_counter()
    if payload.session_id:
        if batches is not None:
            keyboard_blocks.extend(_load_keyboard_blocks_from_preloaded(batches))
            meta["blocks_source"] = "preloaded"
        else:
            keyboard_blocks.extend(
                _load_keyboard_blocks_from_batches(
                    db,
                    payload.session_id,
                    payload.org_id,
                    payload.workspace_id,
                    payload.session_pulse,
                )
            )
            meta["blocks_source"] = "db"
    mark("load_keyboard_blocks", load_blocks_start)

    keyboard_alpha_id = payload.keyboard_alpha_id
    load_alpha_start = perf_counter()
    if keyboard_alpha_id is not None:
        keyboard_blocks.extend(
            _load_keyboard_blocks_from_keyboard_alpha(
                db,
                keyboard_alpha_id,
                payload.org_id,
                payload.workspace_id,
            )
        )
        meta["keyboard_alpha_id"] = keyboard_alpha_id
    mark("load_keyboard_alpha", load_alpha_start)

    extract_start = perf_counter()
    events, _timing = _extract_events_and_timing(keyboard_blocks)
    mark("extract_events", extract_start)
    meta["blocks"] = len(keyboard_blocks)
    meta["events"] = len(events)
    logger.info(
        "keyboard_vectorization start session_id=%s pulse=%s blocks=%s events=%s user_id=%s",
        payload.session_id,
        payload.session_pulse,
        len(keyboard_blocks),
        len(events),
        payload.user_id,
    )

    config = KeyboardVectorConfig(vector_dim=payload.vector_dim)
    vectorize_start = perf_counter()
    result = build_keyboard_vector(events, config)
    mark("vectorize", vectorize_start)
    result["vector_id"] = None

    if result["status"] != "ok":
        logger.info(
            "keyboard_vectorization result session_id=%s pulse=%s status=%s sample_count=%s",
            payload.session_id,
            payload.session_pulse,
            result.get("status"),
            result.get("sample_count"),
        )
        learning_start = perf_counter()
        result["learning"] = _learning_state(db, payload)
        mark("learning_state", learning_start)
        result["performance"] = {
            "total_ms": round((perf_counter() - perf_start) * 1000, 2),
            "timings_ms": timings,
            "meta": meta,
        }
        return result

    if not persist:
        learning_start = perf_counter()
        learning = _learning_state(db, payload)
        mark("learning_state", learning_start)
        if learning:
            result["learning"] = learning
            if learning.get("learning"):
                result["status"] = "learning"
        result["performance"] = {
            "total_ms": round((perf_counter() - perf_start) * 1000, 2),
            "timings_ms": timings,
            "meta": meta,
        }
        return result

    record = KeyboardVector(
        session_id=payload.session_id,
        session_pulse=payload.session_pulse,
        profile_scope="session",
        day_type=None,
        time_bucket=None,
        model_version=result["model_version"],
        feature_version=result["feature_version"],
        vector_dim=result["vector_dim"],
        vector_json=result["vector"],
        features_json=result["features"],
        quality_json=result["quality"],
        sample_count=result["sample_count"],
        keyboard_alpha_id=keyboard_alpha_id,
        org_id=payload.org_id,
        workspace_id=payload.workspace_id,
        user_id=payload.user_id,
    )
    persist_start = perf_counter()
    db.add(record)
    db.commit()
    db.refresh(record)
    mark("persist_db", persist_start)
    result["vector_id"] = record.id
    qdrant_start = perf_counter()
    if defer_qdrant:
        qdrant_status = "deferred"
    else:
        qdrant_status = _upsert_qdrant_vector(db, record, result)
    mark("qdrant_upsert", qdrant_start)
    logger.info(
        "keyboard_vectorization stored session_id=%s pulse=%s vector_id=%s sample_count=%s qdrant=%s",
        payload.session_id,
        payload.session_pulse,
        record.id,
        result.get("sample_count"),
        qdrant_status,
    )
    learning_start = perf_counter()
    learning = _learning_state(db, payload)
    mark("learning_state", learning_start)
    if learning:
        result["learning"] = learning
        if learning.get("learning"):
            result["status"] = "learning"
    if payload.update_profiles:
        profiles_start = perf_counter()
        _update_profiles_and_clusters(
            db,
            record,
            result,
            KeyboardProfileConfig(),
        )
        mark("update_profiles", profiles_start)
    result["performance"] = {
        "total_ms": round((perf_counter() - perf_start) * 1000, 2),
        "timings_ms": timings,
        "meta": meta,
    }
    return result


def _upsert_qdrant_vector(db: Session, record: KeyboardVector, result: dict) -> str:
    vector = result.get("vector") or []
    if not vector or len(vector) != 256:
        return "skipped_empty_vector"
    client = get_qdrant_client()
    if client is None:
        return "skipped_no_client"
    try:
        ensure_collection(client, settings.qdrant_collection, vector_dim=256)
        payload = {
            "vector_type": "keyboard",
            "org_id": record.org_id,
            "workspace_id": record.workspace_id,
            "user_id": record.user_id,
            "session_id": record.session_id,
            "session_pulse": record.session_pulse,
            "vector_dim": record.vector_dim,
            "model_version": record.model_version,
            "feature_version": record.feature_version,
            "created_at": int(record.created_at.timestamp()) if record.created_at else None,
        }
        point_id = upsert_vector(
            client=client,
            collection=settings.qdrant_collection,
            vector=vector,
            payload=payload,
            point_id=record.qdrant_id,
        )
        if record.qdrant_id != point_id:
            record.qdrant_id = point_id
            db.commit()
        return "ok"
    except Exception as exc:
        logger.warning(
            "keyboard_vectorization qdrant upsert failed session_id=%s vector_id=%s error=%s",
            record.session_id,
            record.id,
            exc,
        )
        return "error"


def _load_keyboard_blocks_from_batches(
    db: Session,
    session_id: str,
    org_id: str,
    workspace_id: str,
    session_pulse: int | None,
) -> list[dict]:
    query = select(TelemetryBatch).where(
        TelemetryBatch.session_id == session_id,
        TelemetryBatch.org_id == org_id,
        TelemetryBatch.workspace_id == workspace_id,
    )
    if session_pulse is not None:
        query = query.where(TelemetryBatch.session_pulse == session_pulse)
    batches = db.execute(query).scalars().all()

    blocks: list[dict] = []
    for batch in batches:
        block = _extract_keyboard_block(batch.payload or {})
        if block:
            blocks.append(block)
    return blocks


def _load_keyboard_blocks_from_keyboard_alpha(
    db: Session,
    keyboard_alpha_id: int,
    org_id: str,
    workspace_id: str,
) -> list[dict]:
    record = (
        db.execute(
            select(KeyboardAlpha).where(
                KeyboardAlpha.id == keyboard_alpha_id,
                KeyboardAlpha.org_id == org_id,
                KeyboardAlpha.workspace_id == workspace_id,
            )
        )
        .scalars()
        .first()
    )
    if not record:
        return []
    block = _extract_keyboard_block(record.keyboard_alpha_payload or {})
    return [block] if block else []


def _load_keyboard_blocks_from_preloaded(
    batches: Iterable[TelemetryBatch],
) -> list[dict]:
    blocks: list[dict] = []
    for batch in batches:
        block = _extract_keyboard_block(batch.payload or {})
        if block:
            blocks.append(block)
    return blocks


def _extract_keyboard_block(payload: dict) -> dict | None:
    telemetry = payload.get("telemetry") if isinstance(payload, dict) else None
    if isinstance(telemetry, dict) and isinstance(telemetry.get("keyboard"), dict):
        return telemetry.get("keyboard")
    if isinstance(payload, dict) and isinstance(payload.get("keyboard"), dict):
        return payload.get("keyboard")
    return None


def _extract_events_and_timing(blocks: Iterable[dict]) -> tuple[list, list]:
    events: list = []
    timing: list = []
    for block in blocks:
        block_events = block.get("events") if isinstance(block, dict) else None
        if isinstance(block_events, list):
            events.extend(block_events)
        block_timing = block.get("timing") if isinstance(block, dict) else None
        if isinstance(block_timing, list):
            timing.extend(block_timing)
    return events, timing


def _update_profiles_and_clusters(
    db: Session,
    vector_record: KeyboardVector,
    result: dict,
    config: KeyboardProfileConfig,
) -> None:
    quality = result.get("quality") or {}
    quality_score = float(quality.get("score", 0.0))
    if quality_score < config.min_quality_score:
        return

    profile_scopes = _resolve_profile_scopes(
        db,
        vector_record.session_id,
        vector_record.org_id,
        vector_record.workspace_id,
        vector_record.user_id,
    )

    for scope in profile_scopes:
        _upsert_profile(db, vector_record, result, scope, quality_score)
        _update_clusters(db, vector_record, result, scope, config)

    db.commit()


def update_keyboard_profiles(
    db: Session,
    *,
    vector_id: int,
    result: dict,
    config: KeyboardProfileConfig | None = None,
) -> None:
    """Public wrapper to update keyboard profiles/clusters after gating."""

    record = db.get(KeyboardVector, vector_id)
    if not record:
        return
    _update_profiles_and_clusters(
        db,
        record,
        result,
        config or KeyboardProfileConfig(),
    )


def _resolve_profile_scopes(
    db: Session,
    session_id: str,
    org_id: str,
    workspace_id: str,
    user_id: int | None,
) -> list[tuple[str, str | None, str | None]]:
    scopes: list[tuple[str, str | None, str | None]] = [("global", None, None)]
    if user_id is None:
        return scopes
    session = (
        db.execute(
            select(SessionRecord).where(
                SessionRecord.session_id == session_id,
                SessionRecord.org_id == org_id,
                SessionRecord.workspace_id == workspace_id,
            )
        )
        .scalars()
        .first()
    )
    anchor = session.started_at if session and session.started_at else datetime.now(timezone.utc)
    day_type = "weekday" if anchor.weekday() < 5 else "weekend"
    hour = anchor.hour
    if 5 <= hour < 12:
        time_bucket = "morning"
    elif 12 <= hour < 17:
        time_bucket = "afternoon"
    elif 17 <= hour < 22:
        time_bucket = "evening"
    else:
        time_bucket = "night"
    scopes.append(("day_type", day_type, None))
    scopes.append(("time_of_day", None, time_bucket))
    return scopes


def _learning_state(db: Session, payload: KeyboardVectorRequest) -> dict | None:
    if payload.user_id is None:
        return None
    count = (
        db.execute(
            select(func.count(SessionRecord.id)).where(
                SessionRecord.org_id == payload.org_id,
                SessionRecord.workspace_id == payload.workspace_id,
                SessionRecord.user_id == payload.user_id,
            )
        )
        .scalars()
        .first()
    )
    session_count = int(count or 0)
    required = 5
    remaining = max(0, required - session_count)
    return {
        "learning": session_count < required,
        "sessions_required": required,
        "sessions_seen": session_count,
        "sessions_remaining": remaining,
    }


def _upsert_profile(
    db: Session,
    vector_record: KeyboardVector,
    result: dict,
    scope: tuple[str, str | None, str | None],
    quality_score: float,
) -> None:
    profile_scope, day_type, time_bucket = scope
    vector = result.get("vector") or []
    profile = (
        db.execute(
            select(KeyboardVectorProfile).where(
                KeyboardVectorProfile.org_id == vector_record.org_id,
                KeyboardVectorProfile.workspace_id == vector_record.workspace_id,
                KeyboardVectorProfile.user_id == vector_record.user_id,
                KeyboardVectorProfile.profile_scope == profile_scope,
                KeyboardVectorProfile.day_type == day_type,
                KeyboardVectorProfile.time_bucket == time_bucket,
                KeyboardVectorProfile.model_version == result["model_version"],
                KeyboardVectorProfile.feature_version == result["feature_version"],
                KeyboardVectorProfile.vector_dim == result["vector_dim"],
            )
        )
        .scalars()
        .first()
    )

    if not profile:
        profile = KeyboardVectorProfile(
            profile_scope=profile_scope,
            day_type=day_type,
            time_bucket=time_bucket,
            model_version=result["model_version"],
            feature_version=result["feature_version"],
            vector_dim=result["vector_dim"],
            vector_json=list(vector),
            sample_count=1,
            quality_avg=quality_score,
            stats_json={"last_vector_id": vector_record.id},
            org_id=vector_record.org_id,
            workspace_id=vector_record.workspace_id,
            user_id=vector_record.user_id,
        )
        db.add(profile)
        return

    new_count = profile.sample_count + 1
    profile.vector_json = _normalize_vector(
        _online_mean(profile.vector_json, vector, new_count)
    )
    profile.sample_count = new_count
    profile.quality_avg = _online_avg(profile.quality_avg, quality_score, new_count)
    stats = profile.stats_json or {}
    stats["last_vector_id"] = vector_record.id
    profile.stats_json = stats


def _update_clusters(
    db: Session,
    vector_record: KeyboardVector,
    result: dict,
    scope: tuple[str, str | None, str | None],
    config: KeyboardProfileConfig,
) -> None:
    profile_scope, day_type, time_bucket = scope
    vector = result.get("vector") or []
    clusters = list(
        db.execute(
            select(KeyboardVectorCluster).where(
                KeyboardVectorCluster.org_id == vector_record.org_id,
                KeyboardVectorCluster.workspace_id == vector_record.workspace_id,
                KeyboardVectorCluster.user_id == vector_record.user_id,
                KeyboardVectorCluster.profile_scope == profile_scope,
                KeyboardVectorCluster.day_type == day_type,
                KeyboardVectorCluster.time_bucket == time_bucket,
                KeyboardVectorCluster.model_version == result["model_version"],
                KeyboardVectorCluster.feature_version == result["feature_version"],
                KeyboardVectorCluster.vector_dim == result["vector_dim"],
                KeyboardVectorCluster.active.is_(True),
            )
        ).scalars()
    )

    if not clusters:
        cluster = _create_cluster(db, vector_record, result, scope, 0, vector)
        _assign_cluster(db, vector_record, cluster, vector, 0.0)
        return

    best_cluster, best_distance = _nearest_cluster(clusters, vector)
    if (
        best_distance > config.new_cluster_distance
        and len(clusters) < config.cluster_count
    ):
        cluster_index = max(cluster.cluster_index for cluster in clusters) + 1
        cluster = _create_cluster(
            db, vector_record, result, scope, cluster_index, vector
        )
        _assign_cluster(db, vector_record, cluster, vector, 0.0)
        return

    if best_cluster is None:
        return

    new_count = best_cluster.sample_count + 1
    best_cluster.centroid_json = _normalize_vector(
        _online_mean(best_cluster.centroid_json, vector, new_count)
    )
    best_cluster.sample_count = new_count
    best_cluster.distance_sum += best_distance
    best_cluster.distance_avg = best_cluster.distance_sum / new_count
    metrics = best_cluster.metrics_json or {}
    metrics["last_vector_id"] = vector_record.id
    best_cluster.metrics_json = metrics
    _assign_cluster(db, vector_record, best_cluster, vector, best_distance)


def _create_cluster(
    db: Session,
    vector_record: KeyboardVector,
    result: dict,
    scope: tuple[str, str | None, str | None],
    cluster_index: int,
    vector: list[float],
) -> KeyboardVectorCluster:
    profile_scope, day_type, time_bucket = scope
    cluster = KeyboardVectorCluster(
        cluster_index=cluster_index,
        profile_scope=profile_scope,
        day_type=day_type,
        time_bucket=time_bucket,
        model_version=result["model_version"],
        feature_version=result["feature_version"],
        vector_dim=result["vector_dim"],
        centroid_json=list(vector),
        sample_count=1,
        distance_sum=0.0,
        distance_avg=0.0,
        active=True,
        metrics_json={"last_vector_id": vector_record.id},
        org_id=vector_record.org_id,
        workspace_id=vector_record.workspace_id,
        user_id=vector_record.user_id,
    )
    db.add(cluster)
    db.flush()
    return cluster


def _assign_cluster(
    db: Session,
    vector_record: KeyboardVector,
    cluster: KeyboardVectorCluster,
    vector: list[float],
    distance: float,
) -> None:
    assignment = KeyboardVectorClusterAssignment(
        vector_id=vector_record.id,
        cluster_id=cluster.id,
        distance=distance,
    )
    db.add(assignment)


def _nearest_cluster(
    clusters: list[KeyboardVectorCluster],
    vector: list[float],
) -> tuple[KeyboardVectorCluster | None, float]:
    best_cluster = None
    best_distance = 1.0
    for cluster in clusters:
        centroid = cluster.centroid_json or []
        distance = _cosine_distance(centroid, vector)
        if best_cluster is None or distance < best_distance:
            best_cluster = cluster
            best_distance = distance
    return best_cluster, best_distance


def _online_mean(current: list[float], value: list[float], new_count: int) -> list[float]:
    if not current or len(current) != len(value):
        return list(value)
    return [
        curr + (val - curr) / new_count for curr, val in zip(current, value)
    ]


def _online_avg(current: float, value: float, new_count: int) -> float:
    if new_count <= 1:
        return value
    return current + (value - current) / new_count


def _cosine_distance(a: list[float], b: list[float]) -> float:
    if not a or not b:
        return 1.0
    dot = sum(x * y for x, y in zip(a, b))
    return max(0.0, min(1.0, 1.0 - dot))


def _normalize_vector(values: list[float]) -> list[float]:
    if not values:
        return []
    norm = sum(v * v for v in values) ** 0.5
    if norm <= 0:
        return list(values)
    return [v / norm for v in values]
