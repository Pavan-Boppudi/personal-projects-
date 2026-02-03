"""Mouse vectorization API routes."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ...db._05_session import get_db
from ._01_schemas import MouseVectorRequest, MouseVectorResponse
from ._02_service import compute_mouse_vector

router = APIRouter(prefix="/mouse-vectors", tags=["mouse-vectors"])


@router.post("/compute", response_model=MouseVectorResponse)
def compute_mouse_vector_endpoint(
    payload: MouseVectorRequest,
    db: Session = Depends(get_db),
) -> MouseVectorResponse:
    result = compute_mouse_vector(db, payload)
    return MouseVectorResponse(**result)
