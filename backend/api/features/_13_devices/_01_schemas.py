"""Pydantic schemas for devices."""

from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class DeviceCreate(BaseModel):
    """Create device payload."""

    device_client_id: str = Field(..., max_length=128)
    device_data: dict = Field(default_factory=dict)
    org_id: str
    workspace_id: str


class DeviceUpdate(BaseModel):
    """Update device payload."""

    device_data: dict | None = None


class DeviceRead(BaseModel):
    """Device response model."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    device_client_id: str
    device_data: dict
    org_id: str
    workspace_id: str
    created_at: datetime
    updated_at: datetime