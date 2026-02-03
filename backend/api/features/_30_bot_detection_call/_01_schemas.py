"""Pydantic schemas for unified bot detection calls."""

from __future__ import annotations

from pydantic import BaseModel, Field


class BotDetectionCallRequest(BaseModel):
    """Unified bot detection request for a session pulse."""

    session_id: str = Field(..., max_length=128)
    session_pulse: int | None = None
    device_client_id: str | None = Field(default=None, max_length=128)
    org_id: str
    workspace_id: str
    user_id: int | None = None


class BotDetectionCallResponse(BaseModel):
    """Unified bot detection response."""

    status: str
    session_id: str
    session_pulse: int | None
    bot_checks: dict
    summary: dict