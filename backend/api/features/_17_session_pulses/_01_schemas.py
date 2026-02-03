"""Pydantic schemas for session pulses."""

from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class SessionPulseCreate(BaseModel):
    """Create session pulse payload."""

    session_id: int
    event_type: str = Field(..., max_length=120)
    pulse_payload: dict = Field(default_factory=dict)


class SessionPulseRead(BaseModel):
    """Session pulse response model."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    session_id: int
    event_type: str
    pulse_payload: dict
    created_at: datetime
    updated_at: datetime
