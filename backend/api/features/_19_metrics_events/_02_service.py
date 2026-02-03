"""Metrics event data access layer."""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ...core._25_org_workspace import resolve_org_workspace_sync
from ...db.models import MetricsEvent
from ._01_schemas import MetricsEventCreate


class MetricsEventServiceError(Exception):
    """Base error for metrics event operations."""


class MetricsEventConflictError(MetricsEventServiceError):
    """Raised when metrics event creation conflicts."""


def create_metrics_event(db: Session, payload: MetricsEventCreate) -> MetricsEvent:
    """Create a metrics event."""

    org_id, workspace_id = resolve_org_workspace_sync(
        db,
        org_value=payload.org_id,
        workspace_value=payload.workspace_id,
    )
    entry = MetricsEvent(
        name=payload.name,
        value=payload.value,
        tags=payload.tags,
        org_id=org_id,
        workspace_id=workspace_id,
    )
    db.add(entry)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise MetricsEventConflictError("Metrics event conflict") from exc
    db.refresh(entry)
    return entry


def list_metrics_events(db: Session, skip: int, limit: int) -> list[MetricsEvent]:
    """Return a page of metrics events."""

    return list(db.execute(select(MetricsEvent).offset(skip).limit(limit)).scalars())


def get_metrics_event(db: Session, event_id: int) -> MetricsEvent | None:
    """Fetch a metrics event by id."""

    return db.get(MetricsEvent, event_id)


def delete_metrics_event(db: Session, entry: MetricsEvent) -> None:
    """Delete a metrics event."""

    db.delete(entry)
    db.commit()
