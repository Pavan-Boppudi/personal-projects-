"""Pydantic schemas for keyboard bot detection."""

from __future__ import annotations

from pydantic import BaseModel, Field


class KeyboardBotDetectionRequest(BaseModel):
    """Request to score keyboard bot risk for a session."""

    session_id: str = Field(..., max_length=128)
    org_id: str
    workspace_id: str
    session_pulse: int | None = None
    user_id: int | None = None
    keyboard_alpha_id: int | None = None


class KeyboardBotDetectionResponse(BaseModel):
    """Keyboard bot detection response."""

    score: float
    confidence: float
    status: str
    rule_flags: dict
    components: dict