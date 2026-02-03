"""Mouse bot detection API routes."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ...db._05_session import get_db
from ._01_schemas import MouseBotDetectionRequest, MouseBotDetectionResponse
from ._02_service import evaluate_mouse_bot_detection

router = APIRouter(prefix="/bot-detection/mouse", tags=["bot-detection"])


@router.post("", response_model=MouseBotDetectionResponse)
def evaluate_mouse_bot_detection_endpoint(
    payload: MouseBotDetectionRequest,
    db: Session = Depends(get_db),
) -> MouseBotDetectionResponse:
    result = evaluate_mouse_bot_detection(db, payload)
    return MouseBotDetectionResponse(**result)
