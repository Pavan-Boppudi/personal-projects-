"""Mouse alpha API routes."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ...db._05_session import get_db
from ._01_schemas import MouseAlphaCreate, MouseAlphaRead
from ._02_service import create_mouse_alpha, get_mouse_alpha, list_mouse_alpha

router = APIRouter(prefix="/mouse-alpha", tags=["mouse-alpha"])


@router.post("", response_model=MouseAlphaRead)
def create_mouse_alpha_endpoint(
    payload: MouseAlphaCreate,
    db: Session = Depends(get_db),
) -> MouseAlphaRead:
    record = create_mouse_alpha(db, payload)
    return MouseAlphaRead.model_validate(record)


@router.get("", response_model=list[MouseAlphaRead])
def list_mouse_alpha_endpoint(
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db),
) -> list[MouseAlphaRead]:
    return [MouseAlphaRead.model_validate(item) for item in list_mouse_alpha(db, skip, limit)]


@router.get("/{record_id}", response_model=MouseAlphaRead)
def get_mouse_alpha_endpoint(
    record_id: int,
    db: Session = Depends(get_db),
) -> MouseAlphaRead:
    record = get_mouse_alpha(db, record_id)
    if not record:
        raise HTTPException(status_code=404, detail="Mouse alpha record not found")
    return MouseAlphaRead.model_validate(record)
