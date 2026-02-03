"""Device alpha data access layer."""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from ...core._25_org_workspace import resolve_org_workspace_sync
from ...db.models import DeviceAlpha
from ._01_schemas import DeviceAlphaCreate


def create_device_alpha(db: Session, payload: DeviceAlphaCreate) -> DeviceAlpha:
    """Create a device alpha record."""

    org_id, workspace_id = resolve_org_workspace_sync(
        db,
        org_value=payload.org_id,
        workspace_value=payload.workspace_id,
    )
    record = DeviceAlpha(
        device_client_id=payload.device_client_id,
        fingerprint_id=payload.fingerprint_id,
        device_alpha_payload=payload.device_alpha_payload,
        org_id=org_id,
        workspace_id=workspace_id,
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


def list_device_alpha(db: Session, skip: int, limit: int) -> list[DeviceAlpha]:
    """Return a page of device alpha records."""

    return list(db.execute(select(DeviceAlpha).offset(skip).limit(limit)).scalars())


def get_device_alpha(db: Session, record_id: int) -> DeviceAlpha | None:
    """Fetch a device alpha record by id."""

    return db.get(DeviceAlpha, record_id)
