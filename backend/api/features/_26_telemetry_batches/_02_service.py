"""Telemetry batch data access layer."""

from __future__ import annotations

import logging

from sqlalchemy import select
from sqlalchemy.orm import Session

from ...core._25_org_workspace import resolve_org_workspace_sync
from ...db.models import TelemetryBatch
from ._01_schemas import TelemetryBatchCreate

logger = logging.getLogger(__name__)


def create_telemetry_batch(db: Session, payload: TelemetryBatchCreate) -> TelemetryBatch:
    """Create a telemetry batch record."""

    org_id, workspace_id = resolve_org_workspace_sync(
        db,
        org_value=payload.org_id,
        workspace_value=payload.workspace_id,
    )
    record = TelemetryBatch(
        device_client_id=payload.device_client_id,
        session_id=payload.session_id,
        session_pulse=payload.session_pulse,
        mode=payload.mode,
        action=payload.action,
        payload=payload.payload,
        org_id=org_id,
        workspace_id=workspace_id,
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    summary = _summarize_payload(payload.payload if isinstance(payload.payload, dict) else {})
    logger.info(
        "telemetry_batch stored id=%s session_id=%s pulse=%s mode=%s action=%s "
        "keyboard_events=%s mouse_gestures=%s device_present=%s network_present=%s "
        "org_id=%s workspace_id=%s",
        record.id,
        record.session_id,
        record.session_pulse,
        record.mode,
        record.action,
        summary["keyboard_events"],
        summary["mouse_gestures"],
        summary["device_present"],
        summary["network_present"],
        record.org_id,
        record.workspace_id,
    )
    return record


def list_telemetry_batches(db: Session, skip: int, limit: int) -> list[TelemetryBatch]:
    """Return a page of telemetry batch records."""

    return list(db.execute(select(TelemetryBatch).offset(skip).limit(limit)).scalars())


def get_telemetry_batch(db: Session, record_id: int) -> TelemetryBatch | None:
    """Fetch a telemetry batch record by id."""

    return db.get(TelemetryBatch, record_id)


def _summarize_payload(payload: dict) -> dict:
    telemetry = payload.get("telemetry") if isinstance(payload, dict) else None
    root = telemetry if isinstance(telemetry, dict) else payload if isinstance(payload, dict) else {}

    keyboard = root.get("keyboard") if isinstance(root, dict) else None
    mouse = root.get("mouse") if isinstance(root, dict) else None
    device = root.get("device") if isinstance(root, dict) else None
    network = root.get("network") if isinstance(root, dict) else None

    keyboard_events = 0
    if isinstance(keyboard, dict) and isinstance(keyboard.get("events"), list):
        keyboard_events = len(keyboard.get("events") or [])

    mouse_gestures = 0
    if isinstance(mouse, dict) and isinstance(mouse.get("gestures"), list):
        mouse_gestures = len(mouse.get("gestures") or [])

    return {
        "keyboard_events": keyboard_events,
        "mouse_gestures": mouse_gestures,
        "device_present": isinstance(device, dict),
        "network_present": isinstance(network, dict),
    }
