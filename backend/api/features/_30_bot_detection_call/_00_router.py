"""Unified bot detection call API routes."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ...db._05_session import get_db
from ._01_schemas import BotDetectionCallRequest, BotDetectionCallResponse
from ._02_service import evaluate_bot_detection_call

router = APIRouter(prefix="/bot-detection/call", tags=["bot-detection"])


@router.post("", response_model=BotDetectionCallResponse)
def bot_detection_call_endpoint(
    payload: BotDetectionCallRequest,
    db: Session = Depends(get_db),
) -> BotDetectionCallResponse:
    result = evaluate_bot_detection_call(db, payload)
    return BotDetectionCallResponse(**result)
