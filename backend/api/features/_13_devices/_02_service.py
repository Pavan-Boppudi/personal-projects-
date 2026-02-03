"""Device data access layer."""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ...db.models import Device
from ._01_schemas import DeviceCreate, DeviceUpdate


class DeviceServiceError(Exception):
    """Base error for device operations."""


class DeviceConflictError(DeviceServiceError):
    """Raised when device uniqueness is violated."""


def create_device(db: Session, payload: DeviceCreate) -> Device:
    """Create a device record."""

    device = Device(
        device_client_id=payload.device_client_id,
        device_data=payload.device_data,
        org_id=payload.org_id,
        workspace_id=payload.workspace_id,
    )
    db.add(device)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise DeviceConflictError("Device already exists") from exc
    db.refresh(device)
    return device


def list_devices(db: Session, skip: int, limit: int) -> list[Device]:
    """Return a page of devices."""

    return list(db.execute(select(Device).offset(skip).limit(limit)).scalars())


def get_device(db: Session, device_id: int) -> Device | None:
    """Fetch a device by id."""

    return db.get(Device, device_id)


def update_device(db: Session, device: Device, payload: DeviceUpdate) -> Device:
    """Update a device record."""

    if payload.device_data is not None:
        device.device_data = payload.device_data
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise DeviceConflictError("Device update conflicts with existing data") from exc
    db.refresh(device)
    return device


def delete_device(db: Session, device: Device) -> None:
    """Delete a device record."""

    db.delete(device)
    db.commit()
