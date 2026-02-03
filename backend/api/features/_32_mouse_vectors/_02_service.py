"""Mouse vectorization service layer."""

from __future__ import annotations

import logging
import math
from typing import Iterable
from time import perf_counter

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ...core._00_settings import settings
from ...core._40_qdrant import ensure_collection, get_qdrant_client, upsert_vector
from ...core._30_mouse_vectorization import (
    MouseVectorConfig,
    cosine_distance,
    pack_vector,
    profile_drift_distance,
    unpack_vector,
    vectorize_mouse_gestures,
)
from ...db.models import (
    MouseAlpha,
    MouseVector,
    MouseVectorCluster,
    MouseVectorClusterAssignment,
    MouseVectorProfile,
    Session as SessionRecord,
    TelemetryBatch,
)
from ._01_schemas import MouseVectorRequest

logger = logging.getLogger(__name__)

MAX_CLUSTERS = 8
CLUSTER_DISTANCE_MAX = 0.25


def compute_mouse_vector(
    db: Session,
    payload: MouseVectorRequest,
    *,
    defer_qdrant: bool = False,
    persist: bool = True,
    batches: list[TelemetryBatch] | None = None,
) -> dict:
    """Compute a mouse vector for the requested session and persist it."""

    perf_start = perf_counter()
    timings: dict[str, float] = {}
    meta: dict[str, object] = {
        "persist": persist,
        "defer_qdrant": defer_qdrant,
        "update_profiles": payload.update_profiles,
        "vector_dim": payload.vector_dim,
        "include_vector": payload.include_vector,
    }

    def mark(name: str, start: float) -> None:
        timings[name] = round((perf_counter() - start) * 1000, 2)

    gestures: list = []
    load_gestures_start = perf_counter()
    if payload.session_id:
        if batches is not None:
            gestures.extend(_load_mouse_gestures_from_preloaded(batches))
            meta["gestures_source"] = "preloaded"
        else:
            gestures.extend(
                _load_mouse_gestures_from_batches(
                    db,
                    payload.session_id,
                    payload.org_id,
                    payload.workspace_id,
                    payload.session_pulse,
                )
            )
            meta["gestures_source"] = "db"
    mark("load_mouse_gestures", load_gestures_start)

    load_alpha_start = perf_counter()
    if payload.mouse_alpha_id is not None:
        gestures.extend(
            _load_mouse_gestures_from_mouse_alpha(
                db,
                payload.mouse_alpha_id,
                payload.org_id,
                payload.workspace_id,
            )
        )
        meta["mouse_alpha_id"] = payload.mouse_alpha_id
    mark("load_mouse_alpha", load_alpha_start)
    meta["gestures"] = len(gestures)

    logger.info(
        "mouse_vectorization start session_id=%s pulse=%s gestures=%s user_id=%s",
        payload.session_id,
        payload.session_pulse,
        len(gestures),
        payload.user_id,
    )

    vector_dim = 256 if payload.vector_dim not in (128, 256) else int(payload.vector_dim)
    config = MouseVectorConfig(vector_dim=vector_dim)
    vectorize_start = perf_counter()
    result = vectorize_mouse_gestures(gestures, config=config)
    mark("vectorize", vectorize_start)

    if result["status"] != "ok":
        logger.info(
            "mouse_vectorization result session_id=%s pulse=%s status=%s sample_count=%s",
            payload.session_id,
            payload.session_pulse,
            result.get("status"),
            result.get("sample_count"),
        )
        learning_start = perf_counter()
        learning = _learning_state(db, payload)
        mark("learning_state", learning_start)
        response = {
            "status": result["status"],
            "vector_id": None,
            "vector_dim": result["vector_dim"],
            "model_version": result["model_version"],
            "feature_version": result["feature_version"],
            "sample_count": result["sample_count"],
            "components": result["components"],
            "vector": result["vector"] if payload.include_vector else None,
            "learning": learning,
        }
        response["performance"] = {
            "total_ms": round((perf_counter() - perf_start) * 1000, 2),
            "timings_ms": timings,
            "meta": meta,
        }
        return response

    if not persist:
        learning_start = perf_counter()
        learning = _learning_state(db, payload)
        mark("learning_state", learning_start)
        status = result["status"]
        if learning and learning.get("learning"):
            status = "learning"
        response = {
            "status": status,
            "vector_id": None,
            "vector_dim": result["vector_dim"],
            "model_version": result["model_version"],
            "feature_version": result["feature_version"],
            "sample_count": result["sample_count"],
            "components": result["components"],
            "vector": result["vector"] if payload.include_vector else None,
            "learning": learning,
        }
        response["performance"] = {
            "total_ms": round((perf_counter() - perf_start) * 1000, 2),
            "timings_ms": timings,
            "meta": meta,
        }
        return response

    record = MouseVector(
        session_id=payload.session_id,
        profile_scope=payload.profile_scope or "global",
        day_type=payload.day_type,
        time_bucket=payload.time_bucket,
        model_version=result["model_version"],
        feature_version=result["feature_version"],
        vector_dim=result["vector_dim"],
        vector=pack_vector(result["vector"]),
        sample_count=result["sample_count"],
        org_id=payload.org_id,
        workspace_id=payload.workspace_id,
        user_id=payload.user_id,
    )
    persist_start = perf_counter()
    db.add(record)
    db.commit()
    db.refresh(record)
    mark("persist_db", persist_start)

    qdrant_start = perf_counter()
    if defer_qdrant:
        qdrant_status = "deferred"
    else:
        qdrant_status = _upsert_qdrant_vector(db, record, result)
    mark("qdrant_upsert", qdrant_start)
    logger.info(
        "mouse_vectorization stored session_id=%s pulse=%s vector_id=%s sample_count=%s qdrant=%s",
        payload.session_id,
        payload.session_pulse,
        record.id,
        result.get("sample_count"),
        qdrant_status,
    )

    profile_updates: list[dict] = []
    cluster_update: dict | None = None
    if payload.update_profiles:
        profiles_start = perf_counter()
        profile_updates = _upsert_profiles(db, payload, result, record.id)
        cluster_update = _assign_cluster(db, payload, result, record.id)
        mark("update_profiles", profiles_start)

    learning_start = perf_counter()
    learning = _learning_state(db, payload)
    mark("learning_state", learning_start)
    status = result["status"]
    if learning and learning.get("learning"):
        status = "learning"
    response = {
        "status": status,
        "vector_id": record.id,
        "vector_dim": result["vector_dim"],
        "model_version": result["model_version"],
        "feature_version": result["feature_version"],
        "sample_count": result["sample_count"],
        "components": {
            **result["components"],
            "profile_updates": profile_updates,
            "cluster_assignment": cluster_update,
        },
        "vector": result["vector"] if payload.include_vector else None,
        "learning": learning,
    }
    response["performance"] = {
        "total_ms": round((perf_counter() - perf_start) * 1000, 2),
        "timings_ms": timings,
        "meta": meta,
    }
    return response


def _upsert_qdrant_vector(db: Session, record: MouseVector, result: dict) -> str:
    vector = result.get("vector") or []
    if not vector or len(vector) != 256:
        return "skipped_empty_vector"
    client = get_qdrant_client()
    if client is None:
        return "skipped_no_client"
    try:
        ensure_collection(client, settings.qdrant_collection, vector_dim=256)
        payload = {
            "vector_type": "mouse",
            "org_id": record.org_id,
            "workspace_id": record.workspace_id,
            "user_id": record.user_id,
            "session_id": record.session_id,
            "vector_dim": record.vector_dim,
            "model_version": record.model_version,
            "feature_version": record.feature_version,
            "profile_scope": record.profile_scope,
            "day_type": record.day_type,
            "time_bucket": record.time_bucket,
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
            "mouse_vectorization qdrant upsert failed session_id=%s vector_id=%s error=%s",
            record.session_id,
            record.id,
            exc,
        )
        return "error"


def _load_mouse_gestures_from_batches(
    db: Session,
    session_id: str,
    org_id: str,
    workspace_id: str,
    session_pulse: int | None,
) -> list:
    query = select(TelemetryBatch).where(
        TelemetryBatch.session_id == session_id,
        TelemetryBatch.org_id == org_id,
        TelemetryBatch.workspace_id == workspace_id,
    )
    if session_pulse is not None:
        query = query.where(TelemetryBatch.session_pulse == session_pulse)
    batches = db.execute(query).scalars().all()

    gestures: list = []
    for batch in batches:
        payload = batch.payload or {}
        block = _extract_mouse_block(payload)
        if block:
            gestures.extend(_extract_gestures([block]))
    return gestures


def _load_mouse_gestures_from_mouse_alpha(
    db: Session,
    mouse_alpha_id: int,
    org_id: str,
    workspace_id: str,
) -> list:
    record = (
        db.execute(
            select(MouseAlpha).where(
                MouseAlpha.id == mouse_alpha_id,
                MouseAlpha.org_id == org_id,
                MouseAlpha.workspace_id == workspace_id,
            )
        )
        .scalars()
        .first()
    )
    if not record:
        return []
    block = _extract_mouse_block(record.mouse_alpha_payload or {})
    return _extract_gestures([block]) if block else []


def _load_mouse_gestures_from_preloaded(
    batches: Iterable[TelemetryBatch],
) -> list:
    gestures: list = []
    for batch in batches:
        payload = batch.payload or {}
        block = _extract_mouse_block(payload)
        if block:
            gestures.extend(_extract_gestures([block]))
    return gestures


def _extract_mouse_block(payload: dict) -> dict | None:
    telemetry = payload.get("telemetry") if isinstance(payload, dict) else None
    if isinstance(telemetry, dict) and isinstance(telemetry.get("mouse"), dict):
        return telemetry.get("mouse")
    if isinstance(payload, dict) and isinstance(payload.get("mouse"), dict):
        return payload.get("mouse")
    return None


def _extract_gestures(blocks: Iterable[dict]) -> list:
    gestures: list = []
    for block in blocks:
        block_gestures = block.get("gestures") if isinstance(block, dict) else None
        if isinstance(block_gestures, list):
            gestures.extend(block_gestures)
    return gestures


def _learning_state(db: Session, payload: MouseVectorRequest) -> dict | None:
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


def _upsert_profiles(
    db: Session,
    payload: MouseVectorRequest,
    result: dict,
    vector_id: int,
) -> list[dict]:
    targets = _profile_targets(payload)
    updates: list[dict] = []
    if not targets:
        return updates
    vector = result["vector"]
    if not vector:
        return updates

    for target in targets:
        profile_scope, day_type, time_bucket = target
        existing = _get_profile(
            db,
            payload,
            result,
            profile_scope,
            day_type,
            time_bucket,
        )
        if existing is None:
            created = MouseVectorProfile(
                profile_scope=profile_scope,
                day_type=day_type,
                time_bucket=time_bucket,
                model_version=result["model_version"],
                feature_version=result["feature_version"],
                vector_dim=result["vector_dim"],
                vector=pack_vector(vector),
                sample_count=int(result["sample_count"]),
                org_id=payload.org_id,
                workspace_id=payload.workspace_id,
                user_id=payload.user_id,
            )
            db.add(created)
            db.commit()
            db.refresh(created)
            updates.append(
                {
                    "profile_id": created.id,
                    "profile_scope": profile_scope,
                    "day_type": day_type,
                    "time_bucket": time_bucket,
                    "distance": 0.0,
                    "action": "created",
                }
            )
            continue

        previous_vector = unpack_vector(existing.vector)
        drift = profile_drift_distance(vector, previous_vector)
        merged = _merge_vectors(previous_vector, vector, existing.sample_count, result["sample_count"])
        existing.vector = pack_vector(merged)
        existing.sample_count = int(existing.sample_count + result["sample_count"])
        db.commit()
        updates.append(
            {
                "profile_id": existing.id,
                "profile_scope": profile_scope,
                "day_type": day_type,
                "time_bucket": time_bucket,
                "distance": drift,
                "action": "updated",
            }
        )
    return updates


def _get_profile(
    db: Session,
    payload: MouseVectorRequest,
    result: dict,
    profile_scope: str,
    day_type: str | None,
    time_bucket: str | None,
) -> MouseVectorProfile | None:
    query = (
        select(MouseVectorProfile)
        .where(MouseVectorProfile.org_id == payload.org_id)
        .where(MouseVectorProfile.workspace_id == payload.workspace_id)
        .where(MouseVectorProfile.profile_scope == profile_scope)
        .where(MouseVectorProfile.model_version == result["model_version"])
        .where(MouseVectorProfile.feature_version == result["feature_version"])
        .where(MouseVectorProfile.vector_dim == result["vector_dim"])
    )
    if payload.user_id is not None:
        query = query.where(MouseVectorProfile.user_id == payload.user_id)
    else:
        query = query.where(MouseVectorProfile.user_id.is_(None))
    if day_type is None:
        query = query.where(MouseVectorProfile.day_type.is_(None))
    else:
        query = query.where(MouseVectorProfile.day_type == day_type)
    if time_bucket is None:
        query = query.where(MouseVectorProfile.time_bucket.is_(None))
    else:
        query = query.where(MouseVectorProfile.time_bucket == time_bucket)
    return db.execute(query).scalars().first()


def _profile_targets(payload: MouseVectorRequest) -> list[tuple[str, str | None, str | None]]:
    scope = (payload.profile_scope or "global").lower()
    targets: list[tuple[str, str | None, str | None]] = []
    if scope == "all":
        targets.append(("global", None, None))
        if payload.day_type:
            targets.append(("day_type", payload.day_type, None))
        if payload.time_bucket:
            targets.append(("time_of_day", None, payload.time_bucket))
        return targets
    if scope == "day_type":
        if payload.day_type:
            targets.append(("day_type", payload.day_type, None))
        else:
            targets.append(("global", None, None))
        return targets
    if scope == "time_of_day":
        if payload.time_bucket:
            targets.append(("time_of_day", None, payload.time_bucket))
        else:
            targets.append(("global", None, None))
        return targets
    targets.append(("global", None, None))
    return targets


def _assign_cluster(
    db: Session,
    payload: MouseVectorRequest,
    result: dict,
    vector_id: int,
) -> dict | None:
    vector = result.get("vector")
    if not vector:
        return None

    profile_scope = payload.profile_scope or "global"
    if profile_scope == "all":
        profile_scope = "global"
    query = (
        select(MouseVectorCluster)
        .where(MouseVectorCluster.org_id == payload.org_id)
        .where(MouseVectorCluster.workspace_id == payload.workspace_id)
        .where(MouseVectorCluster.profile_scope == profile_scope)
        .where(MouseVectorCluster.model_version == result["model_version"])
        .where(MouseVectorCluster.feature_version == result["feature_version"])
        .where(MouseVectorCluster.vector_dim == result["vector_dim"])
    )
    if payload.user_id is not None:
        query = query.where(MouseVectorCluster.user_id == payload.user_id)
    else:
        query = query.where(MouseVectorCluster.user_id.is_(None))
    if payload.day_type is None:
        query = query.where(MouseVectorCluster.day_type.is_(None))
    else:
        query = query.where(MouseVectorCluster.day_type == payload.day_type)
    if payload.time_bucket is None:
        query = query.where(MouseVectorCluster.time_bucket.is_(None))
    else:
        query = query.where(MouseVectorCluster.time_bucket == payload.time_bucket)
    clusters = db.execute(query).scalars().all()

    if not clusters:
        cluster = _create_cluster(db, payload, result, vector, cluster_index=1)
        _record_assignment(db, vector_id, cluster.id, 0.0)
        return {"cluster_id": cluster.id, "cluster_index": cluster.cluster_index, "distance": 0.0}

    min_cluster = None
    min_distance = None
    for cluster in clusters:
        centroid = unpack_vector(cluster.centroid)
        distance = cosine_distance(vector, centroid)
        if min_distance is None or distance < min_distance:
            min_distance = distance
            min_cluster = cluster

    if min_distance is None:
        return None

    if min_distance > CLUSTER_DISTANCE_MAX and len(clusters) < MAX_CLUSTERS:
        cluster_index = max(cluster.cluster_index for cluster in clusters) + 1
        cluster = _create_cluster(db, payload, result, vector, cluster_index=cluster_index)
        _record_assignment(db, vector_id, cluster.id, min_distance)
        return {
            "cluster_id": cluster.id,
            "cluster_index": cluster.cluster_index,
            "distance": min_distance,
            "created": True,
        }

    if min_cluster is None:
        return None
    centroid = unpack_vector(min_cluster.centroid)
    merged = _merge_vectors(centroid, vector, min_cluster.sample_count, result["sample_count"])
    min_cluster.centroid = pack_vector(merged)
    min_cluster.sample_count = int(min_cluster.sample_count + result["sample_count"])
    min_cluster.distance_sum += float(min_distance)
    min_cluster.distance_avg = (
        min_cluster.distance_sum / min_cluster.sample_count if min_cluster.sample_count else 0.0
    )
    db.commit()
    _record_assignment(db, vector_id, min_cluster.id, float(min_distance))
    return {
        "cluster_id": min_cluster.id,
        "cluster_index": min_cluster.cluster_index,
        "distance": min_distance,
        "created": False,
    }


def update_mouse_profiles(
    db: Session,
    payload: MouseVectorRequest,
    result: dict,
    *,
    vector_id: int,
) -> dict:
    """Public wrapper to update mouse profiles/clusters after gating."""

    profile_updates = _upsert_profiles(db, payload, result, vector_id)
    cluster_update = _assign_cluster(db, payload, result, vector_id)
    return {
        "profile_updates": profile_updates,
        "cluster_assignment": cluster_update,
    }


def _create_cluster(
    db: Session,
    payload: MouseVectorRequest,
    result: dict,
    vector: list[float],
    cluster_index: int,
) -> MouseVectorCluster:
    profile_scope = payload.profile_scope or "global"
    if profile_scope == "all":
        profile_scope = "global"
    cluster = MouseVectorCluster(
        cluster_index=cluster_index,
        profile_scope=profile_scope,
        day_type=payload.day_type,
        time_bucket=payload.time_bucket,
        model_version=result["model_version"],
        feature_version=result["feature_version"],
        vector_dim=result["vector_dim"],
        centroid=pack_vector(vector),
        sample_count=int(result["sample_count"]),
        distance_sum=0.0,
        distance_avg=0.0,
        org_id=payload.org_id,
        workspace_id=payload.workspace_id,
        user_id=payload.user_id,
        active=True,
    )
    db.add(cluster)
    db.commit()
    db.refresh(cluster)
    return cluster


def _record_assignment(db: Session, vector_id: int, cluster_id: int, distance: float) -> None:
    assignment = MouseVectorClusterAssignment(
        vector_id=vector_id,
        cluster_id=cluster_id,
        distance=distance,
    )
    db.add(assignment)
    db.commit()


def _merge_vectors(
    base: list[float],
    new: list[float],
    base_count: int,
    new_count: int,
) -> list[float]:
    total = base_count + new_count
    if total <= 0:
        return list(new)
    merged = []
    for base_value, new_value in zip(base, new):
        merged.append((base_value * base_count + new_value * new_count) / total)
    norm = math.sqrt(sum(value * value for value in merged))
    if norm > 0:
        merged = [value / norm for value in merged]
    return merged
