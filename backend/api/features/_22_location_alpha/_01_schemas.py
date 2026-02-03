"""Pydantic schemas for location alpha telemetry."""

from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class LocationAlphaCreate(BaseModel):
    """Create location alpha payload."""

    device_client_id: str = Field(..., max_length=128)
    location_client_id: str = Field(..., max_length=128)
    location_alpha_payload: dict = Field(default_factory=dict)
    org_id: str
    workspace_id: str


class LocationAlphaRead(BaseModel):
    """Location alpha response model."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    device_client_id: str
    location_client_id: str
    location_alpha_payload: dict
    org_id: str
    workspace_id: str
    created_at: datetime
    updated_at: datetime