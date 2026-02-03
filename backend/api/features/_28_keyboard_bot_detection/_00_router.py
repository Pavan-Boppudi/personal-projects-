"""Keyboard bot detection API routes."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ...db._05_session import get_db
from ._01_schemas import KeyboardBotDetectionRequest, KeyboardBotDetectionResponse
from ._02_service import evaluate_keyboard_bot_detection

router = APIRouter(prefix="/bot-detection/keyboard", tags=["bot-detection"])


@router.post("", response_model=KeyboardBotDetectionResponse)
def evaluate_keyboard_bot_detection_endpoint(
    payload: KeyboardBotDetectionRequest,
    db: Session = Depends(get_db),
) -> KeyboardBotDetectionResponse:
    result = evaluate_keyboard_bot_detection(db, payload)
    return KeyboardBotDetectionResponse(**result)
