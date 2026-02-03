"""Pydantic schemas for network alpha telemetry."""

from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class NetworkAlphaCreate(BaseModel):
    """Create network alpha payload."""

    device_client_id: str = Field(..., max_length=128)
    fingerprint_id: str = Field(..., max_length=128)
    network_alpha_payload: dict = Field(default_factory=dict)
    org_id: str
    workspace_id: str


class NetworkAlphaRead(BaseModel):
    """Network alpha response model."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    device_client_id: str
    fingerprint_id: str
    network_alpha_payload: dict
    org_id: str
    workspace_id: str
    created_at: datetime
    updated_at: datetime