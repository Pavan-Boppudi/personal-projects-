"""Pydantic schemas for mouse bot detection."""

from __future__ import annotations

from pydantic import BaseModel, Field


class MouseBotDetectionRequest(BaseModel):
    """Request to score mouse/gesture bot risk for a session."""

    session_id: str = Field(..., max_length=128)
    org_id: str
    workspace_id: str
    session_pulse: int | None = None
    user_id: int | None = None
    mouse_alpha_id: int | None = None


class MouseBotDetectionResponse(BaseModel):
    """Mouse bot detection response."""

    score: float
    confidence: float
    status: str
    rule_flags: dict
    components: dict