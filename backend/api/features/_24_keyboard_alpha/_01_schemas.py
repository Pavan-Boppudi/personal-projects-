"""Pydantic schemas for keyboard alpha telemetry."""

from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class KeyboardAlphaCreate(BaseModel):
    """Create keyboard alpha payload."""

    device_client_id: str = Field(..., max_length=128)
    fingerprint_id: str = Field(..., max_length=128)
    keyboard_alpha_payload: dict = Field(default_factory=dict)
    org_id: str
    workspace_id: str


class KeyboardAlphaRead(BaseModel):
    """Keyboard alpha response model."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    device_client_id: str
    fingerprint_id: str
    keyboard_alpha_payload: dict
    org_id: str
    workspace_id: str
    created_at: datetime
    updated_at: datetime