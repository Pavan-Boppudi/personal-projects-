"""Keyboard alpha data access layer."""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from ...core._25_org_workspace import resolve_org_workspace_sync
from ...db.models import KeyboardAlpha
from ._01_schemas import KeyboardAlphaCreate


def create_keyboard_alpha(db: Session, payload: KeyboardAlphaCreate) -> KeyboardAlpha:
    """Create a keyboard alpha record."""

    org_id, workspace_id = resolve_org_workspace_sync(
        db,
        org_value=payload.org_id,
        workspace_value=payload.workspace_id,
    )
    record = KeyboardAlpha(
        device_client_id=payload.device_client_id,
        fingerprint_id=payload.fingerprint_id,
        keyboard_alpha_payload=payload.keyboard_alpha_payload,
        org_id=org_id,
        workspace_id=workspace_id,
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


def list_keyboard_alpha(db: Session, skip: int, limit: int) -> list[KeyboardAlpha]:
    """Return a page of keyboard alpha records."""

    return list(db.execute(select(KeyboardAlpha).offset(skip).limit(limit)).scalars())


def get_keyboard_alpha(db: Session, record_id: int) -> KeyboardAlpha | None:
    """Fetch a keyboard alpha record by id."""

    return db.get(KeyboardAlpha, record_id)
