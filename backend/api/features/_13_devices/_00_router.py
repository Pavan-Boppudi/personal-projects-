"""Device endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from ...db._05_session import get_db
from ._01_schemas import DeviceCreate, DeviceRead, DeviceUpdate
from ._02_service import (
    DeviceConflictError,
    create_device,
    delete_device,
    get_device,
    list_devices,
    update_device,
)

router = APIRouter(prefix="/devices", tags=["devices"])


@router.post("", response_model=DeviceRead, status_code=status.HTTP_201_CREATED)
def create_device_endpoint(
    payload: DeviceCreate, db: Session = Depends(get_db)
) -> DeviceRead:
    """Create a device."""

    try:
        device = create_device(db, payload)
    except DeviceConflictError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    return DeviceRead.model_validate(device)


@router.get("", response_model=list[DeviceRead])
def list_devices_endpoint(
    skip: int = 0, limit: int = 100, db: Session = Depends(get_db)
) -> list[DeviceRead]:
    """List devices with pagination."""

    return [DeviceRead.model_validate(device) for device in list_devices(db, skip, limit)]


@router.get("/{device_id}", response_model=DeviceRead)
def get_device_endpoint(device_id: int, db: Session = Depends(get_db)) -> DeviceRead:
    """Fetch a device by id."""

    device = get_device(db, device_id)
    if not device:
        raise HTTPException(status_code=404, detail="Device not found")
    return DeviceRead.model_validate(device)


@router.put("/{device_id}", response_model=DeviceRead)
def update_device_endpoint(
    device_id: int, payload: DeviceUpdate, db: Session = Depends(get_db)
) -> DeviceRead:
    """Update a device by id."""

    device = get_device(db, device_id)
    if not device:
        raise HTTPException(status_code=404, detail="Device not found")
    try:
        device = update_device(db, device, payload)
    except DeviceConflictError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    return DeviceRead.model_validate(device)


@router.delete("/{device_id}", status_code=status.HTTP_200_OK)
def delete_device_endpoint(device_id: int, db: Session = Depends(get_db)) -> None:
    """Delete a device by id."""

    device = get_device(db, device_id)
    if not device:
        raise HTTPException(status_code=404, detail="Device not found")
    delete_device(db, device)
    return Response(status_code=status.HTTP_200_OK)
