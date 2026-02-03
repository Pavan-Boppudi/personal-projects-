"""Location alpha data access layer."""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from ...core._25_org_workspace import resolve_org_workspace_sync
from ...db.models import LocationAlpha
from ._01_schemas import LocationAlphaCreate


def create_location_alpha(db: Session, payload: LocationAlphaCreate) -> LocationAlpha:
    """Create a location alpha record."""

    org_id, workspace_id = resolve_org_workspace_sync(
        db,
        org_value=payload.org_id,
        workspace_value=payload.workspace_id,
    )
    record = LocationAlpha(
        device_client_id=payload.device_client_id,
        location_client_id=payload.location_client_id,
        location_alpha_payload=payload.location_alpha_payload,
        org_id=org_id,
        workspace_id=workspace_id,
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


def list_location_alpha(db: Session, skip: int, limit: int) -> list[LocationAlpha]:
    """Return a page of location alpha records."""

    return list(db.execute(select(LocationAlpha).offset(skip).limit(limit)).scalars())


def get_location_alpha(db: Session, record_id: int) -> LocationAlpha | None:
    """Fetch a location alpha record by id."""

    return db.get(LocationAlpha, record_id)
