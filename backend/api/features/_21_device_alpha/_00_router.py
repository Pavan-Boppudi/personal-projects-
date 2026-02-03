"""Device alpha endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from ...db._05_session import get_db
from ._01_schemas import DeviceAlphaCreate, DeviceAlphaRead
from ._02_service import create_device_alpha, get_device_alpha, list_device_alpha

router = APIRouter(prefix="/device-alpha", tags=["device-alpha"])


@router.post("", response_model=DeviceAlphaRead, status_code=status.HTTP_201_CREATED)
def create_device_alpha_endpoint(
    payload: DeviceAlphaCreate, db: Session = Depends(get_db)
) -> DeviceAlphaRead:
    """Create a device alpha record."""

    record = create_device_alpha(db, payload)
    return DeviceAlphaRead.model_validate(record)


@router.get("", response_model=list[DeviceAlphaRead])
def list_device_alpha_endpoint(
    skip: int = 0, limit: int = 100, db: Session = Depends(get_db)
) -> list[DeviceAlphaRead]:
    """List device alpha records with pagination."""

    return [DeviceAlphaRead.model_validate(item) for item in list_device_alpha(db, skip, limit)]


@router.get("/{record_id}", response_model=DeviceAlphaRead)
def get_device_alpha_endpoint(
    record_id: int, db: Session = Depends(get_db)
) -> DeviceAlphaRead:
    """Fetch a device alpha record by id."""

    record = get_device_alpha(db, record_id)
    if not record:
        raise HTTPException(status_code=404, detail="Device alpha record not found")
    return DeviceAlphaRead.model_validate(record)
