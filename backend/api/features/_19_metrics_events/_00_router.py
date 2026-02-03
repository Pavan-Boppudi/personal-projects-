"""Metrics event endpoints."""

from __future__ import annotations

from datetime import datetime
import json
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy.orm import Session

from ...core._00_settings import settings
from ...core.utils import get_db_pool
from ...core._25_org_workspace import resolve_org_workspace_async
from ...db._05_session import get_db
from ._01_schemas import MetricsEventCreate, MetricsEventRead
from ._02_service import (
    MetricsEventConflictError,
    create_metrics_event,
    delete_metrics_event,
    get_metrics_event,
    list_metrics_events,
)

router = APIRouter(prefix="/metrics-events", tags=["metrics-events"])


def _normalize_uuid(value: object) -> object:
    if isinstance(value, UUID):
        return str(value)
    return value


@router.post("", response_model=MetricsEventRead, status_code=status.HTTP_201_CREATED)
async def create_metrics_event_endpoint(
    payload: MetricsEventCreate,
    request: Request,
) -> MetricsEventRead:
    """Create a metrics event."""

    if settings.database_type.lower() in {"postgres", "postgresql"}:
        pool = await get_db_pool()
        now = datetime.utcnow()
        tags_payload = payload.tags
        if not isinstance(tags_payload, str):
            tags_payload = json.dumps(tags_payload, default=str)
        async with pool.acquire() as conn:
            async with conn.transaction():
                org_uuid, workspace_uuid = await resolve_org_workspace_async(
                    conn,
                    org_value=payload.org_id,
                    workspace_value=payload.workspace_id,
                )
                row = await conn.fetchrow(
                    """
                    INSERT INTO metrics_events (
                        name,
                        value,
                        tags,
                        org_id,
                        workspace_id,
                        created_at,
                        updated_at
                    )
                    VALUES ($1,$2,$3,$4,$5,$6,$7)
                    RETURNING
                        id,
                        name,
                        value,
                        tags,
                        org_id,
                        workspace_id,
                        created_at,
                        updated_at
                    """,
                    payload.name,
                    payload.value,
                    tags_payload,
                    org_uuid,
                    workspace_uuid,
                    now,
                    now,
                )
        record = dict(row)
        record["org_id"] = _normalize_uuid(record.get("org_id"))
        record["workspace_id"] = _normalize_uuid(record.get("workspace_id"))
        if isinstance(record.get("tags"), str):
            try:
                record["tags"] = json.loads(record["tags"])
            except json.JSONDecodeError:
                record["tags"] = {}
        return MetricsEventRead(**record)

    db: Session = request.app.state.sessionmaker()
    try:
        entry = create_metrics_event(db, payload)
    except MetricsEventConflictError as exc:
        db.close()
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    try:
        return MetricsEventRead.model_validate(entry)
    finally:
        db.close()


@router.get("", response_model=list[MetricsEventRead])
def list_metrics_events_endpoint(
    skip: int = 0, limit: int = 100, db: Session = Depends(get_db)
) -> list[MetricsEventRead]:
    """List metrics events with pagination."""

    return [MetricsEventRead.model_validate(item) for item in list_metrics_events(db, skip, limit)]


@router.get("/{event_id}", response_model=MetricsEventRead)
def get_metrics_event_endpoint(
    event_id: int, db: Session = Depends(get_db)
) -> MetricsEventRead:
    """Fetch a metrics event by id."""

    entry = get_metrics_event(db, event_id)
    if not entry:
        raise HTTPException(status_code=404, detail="Metrics event not found")
    return MetricsEventRead.model_validate(entry)


@router.delete("/{event_id}", status_code=status.HTTP_200_OK)
def delete_metrics_event_endpoint(event_id: int, db: Session = Depends(get_db)) -> None:
    """Delete a metrics event."""

    entry = get_metrics_event(db, event_id)
    if not entry:
        raise HTTPException(status_code=404, detail="Metrics event not found")
    delete_metrics_event(db, entry)
    return Response(status_code=status.HTTP_200_OK)
