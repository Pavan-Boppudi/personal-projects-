"""Keyboard vectorization API routes."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ...db._05_session import get_db
from ._01_schemas import KeyboardVectorRequest, KeyboardVectorResponse
from ._02_service import compute_keyboard_vector

router = APIRouter(prefix="/keyboard-vectors", tags=["keyboard"])


@router.post("/compute", response_model=KeyboardVectorResponse)
def compute_keyboard_vector_endpoint(
    payload: KeyboardVectorRequest,
    db: Session = Depends(get_db),
) -> KeyboardVectorResponse:
    result = compute_keyboard_vector(db, payload)
    return KeyboardVectorResponse(**result)
