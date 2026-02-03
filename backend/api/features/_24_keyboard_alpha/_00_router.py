"""Keyboard alpha API routes."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ...db._05_session import get_db
from ._01_schemas import KeyboardAlphaCreate, KeyboardAlphaRead
from ._02_service import create_keyboard_alpha, get_keyboard_alpha, list_keyboard_alpha

router = APIRouter(prefix="/keyboard-alpha", tags=["keyboard-alpha"])


@router.post("", response_model=KeyboardAlphaRead)
def create_keyboard_alpha_endpoint(
    payload: KeyboardAlphaCreate,
    db: Session = Depends(get_db),
) -> KeyboardAlphaRead:
    record = create_keyboard_alpha(db, payload)
    return KeyboardAlphaRead.model_validate(record)


@router.get("", response_model=list[KeyboardAlphaRead])
def list_keyboard_alpha_endpoint(
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db),
) -> list[KeyboardAlphaRead]:
    return [KeyboardAlphaRead.model_validate(item) for item in list_keyboard_alpha(db, skip, limit)]


@router.get("/{record_id}", response_model=KeyboardAlphaRead)
def get_keyboard_alpha_endpoint(
    record_id: int,
    db: Session = Depends(get_db),
) -> KeyboardAlphaRead:
    record = get_keyboard_alpha(db, record_id)
    if not record:
        raise HTTPException(status_code=404, detail="Keyboard alpha record not found")
    return KeyboardAlphaRead.model_validate(record)
