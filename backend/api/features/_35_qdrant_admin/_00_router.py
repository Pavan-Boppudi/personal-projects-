"""Qdrant admin API routes."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Header, HTTPException
from sqlalchemy.orm import Session

from ...core._00_settings import settings
from ...core._40_qdrant import (
    build_filter,
    delete_by_filter,
    ensure_collection,
    get_qdrant_client,
    upsert_vector,
)
from ...core._30_mouse_vectorization import unpack_vector
from ...db._05_session import get_db
from ...db.models import KeyboardVector, MouseVector
from ._01_schemas import (
    QdrantEnsureRequest,
    QdrantEnsureResponse,
    QdrantRehydrateResponse,
    QdrantUserRequest,
)

router = APIRouter(prefix="/qdrant", tags=["qdrant"])


def _require_admin_key(x_admin_key: str | None) -> None:
    if settings.admin_api_key and x_admin_key != settings.admin_api_key:
        raise HTTPException(status_code=401, detail="Invalid admin key.")


@router.post("/ensure-collection", response_model=QdrantEnsureResponse)
def ensure_collection_endpoint(
    payload: QdrantEnsureRequest,
    x_admin_key: str | None = Header(default=None, alias="X-Admin-Key"),
) -> QdrantEnsureResponse:
    _require_admin_key(x_admin_key)
    if not settings.qdrant_enabled:
        raise HTTPException(status_code=400, detail="Qdrant is disabled.")
    client = get_qdrant_client()
    if client is None:
        raise HTTPException(status_code=503, detail="Qdrant client not configured.")
    ensure_collection(client, settings.qdrant_collection, vector_dim=payload.vector_dim)
    return QdrantEnsureResponse(
        collection=settings.qdrant_collection,
        vector_dim=payload.vector_dim,
        status="ok",
    )


@router.get("/health")
def qdrant_health(
    x_admin_key: str | None = Header(default=None, alias="X-Admin-Key"),
) -> dict:
    _require_admin_key(x_admin_key)
    if not settings.qdrant_enabled:
        return {"status": "disabled"}
    client = get_qdrant_client()
    if client is None:
        return {"status": "not_configured"}
    try:
        collection = client.get_collection(settings.qdrant_collection)
        return {
            "status": "ok",
            "collection": settings.qdrant_collection,
            "vectors_count": getattr(collection, "vectors_count", None),
        }
    except Exception as exc:
        return {"status": "error", "error": str(exc)}


@router.post("/users/{user_id}/delete")
def qdrant_delete_user_vectors(
    user_id: int,
    payload: QdrantUserRequest,
    x_admin_key: str | None = Header(default=None, alias="X-Admin-Key"),
) -> dict:
    _require_admin_key(x_admin_key)
    if not settings.qdrant_enabled:
        raise HTTPException(status_code=400, detail="Qdrant is disabled.")
    client = get_qdrant_client()
    if client is None:
        raise HTTPException(status_code=503, detail="Qdrant client not configured.")
    qfilter = build_filter(
        org_id=payload.org_id,
        workspace_id=payload.workspace_id,
        user_id=user_id,
        vector_type=payload.vector_type,
    )
    if qfilter is None:
        raise HTTPException(status_code=400, detail="Missing filter parameters.")
    delete_by_filter(
        client=client,
        collection=settings.qdrant_collection,
        qfilter=qfilter,
    )
    return {"status": "ok"}


@router.post("/users/{user_id}/rehydrate", response_model=QdrantRehydrateResponse)
def qdrant_rehydrate_user_vectors(
    user_id: int,
    payload: QdrantUserRequest,
    db: Session = Depends(get_db),
    x_admin_key: str | None = Header(default=None, alias="X-Admin-Key"),
) -> QdrantRehydrateResponse:
    _require_admin_key(x_admin_key)
    if not settings.qdrant_enabled:
        raise HTTPException(status_code=400, detail="Qdrant is disabled.")
    client = get_qdrant_client()
    if client is None:
        raise HTTPException(status_code=503, detail="Qdrant client not configured.")
    ensure_collection(client, settings.qdrant_collection, vector_dim=256)

    keyboard_upserts = 0
    mouse_upserts = 0

    if payload.vector_type in (None, "keyboard"):
        rows = (
            db.query(KeyboardVector)
            .filter(KeyboardVector.org_id == payload.org_id)
            .filter(KeyboardVector.workspace_id == payload.workspace_id)
            .filter(KeyboardVector.user_id == user_id)
            .filter(KeyboardVector.vector_dim == 256)
            .all()
        )
        for record in rows:
            vector = record.vector_json or []
            if not vector:
                continue
            point_id = upsert_vector(
                client=client,
                collection=settings.qdrant_collection,
                vector=vector,
                payload={
                    "vector_type": "keyboard",
                    "org_id": record.org_id,
                    "workspace_id": record.workspace_id,
                    "user_id": record.user_id,
                    "session_id": record.session_id,
                    "session_pulse": record.session_pulse,
                    "vector_dim": record.vector_dim,
                    "model_version": record.model_version,
                    "feature_version": record.feature_version,
                    "created_at": int(record.created_at.timestamp())
                    if record.created_at
                    else None,
                },
                point_id=record.qdrant_id,
            )
            if record.qdrant_id != point_id:
                record.qdrant_id = point_id
            keyboard_upserts += 1
        db.commit()

    if payload.vector_type in (None, "mouse"):
        rows = (
            db.query(MouseVector)
            .filter(MouseVector.org_id == payload.org_id)
            .filter(MouseVector.workspace_id == payload.workspace_id)
            .filter(MouseVector.user_id == user_id)
            .filter(MouseVector.vector_dim == 256)
            .all()
        )
        for record in rows:
            vector = unpack_vector(record.vector)
            if not vector:
                continue
            point_id = upsert_vector(
                client=client,
                collection=settings.qdrant_collection,
                vector=vector,
                payload={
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
                    "created_at": int(record.created_at.timestamp())
                    if record.created_at
                    else None,
                },
                point_id=record.qdrant_id,
            )
            if record.qdrant_id != point_id:
                record.qdrant_id = point_id
            mouse_upserts += 1
        db.commit()

    return QdrantRehydrateResponse(
        status="ok",
        keyboard_upserts=keyboard_upserts,
        mouse_upserts=mouse_upserts,
    )
