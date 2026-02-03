"""Network alpha data access layer."""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from ...core._25_org_workspace import resolve_org_workspace_sync
from ...db.models import NetworkAlpha
from ._01_schemas import NetworkAlphaCreate


def create_network_alpha(db: Session, payload: NetworkAlphaCreate) -> NetworkAlpha:
    """Create a network alpha record."""

    org_id, workspace_id = resolve_org_workspace_sync(
        db,
        org_value=payload.org_id,
        workspace_value=payload.workspace_id,
    )
    record = NetworkAlpha(
        device_client_id=payload.device_client_id,
        fingerprint_id=payload.fingerprint_id,
        network_alpha_payload=payload.network_alpha_payload,
        org_id=org_id,
        workspace_id=workspace_id,
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


def list_network_alpha(db: Session, skip: int, limit: int) -> list[NetworkAlpha]:
    """Return a page of network alpha records."""

    return list(db.execute(select(NetworkAlpha).offset(skip).limit(limit)).scalars())


def get_network_alpha(db: Session, record_id: int) -> NetworkAlpha | None:
    """Fetch a network alpha record by id."""

    return db.get(NetworkAlpha, record_id)
