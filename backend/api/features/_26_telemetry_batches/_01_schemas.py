"""Pydantic schemas for telemetry batches."""

from __future__ import annotations

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator


class TelemetryBatchCreate(BaseModel):
    """Create telemetry batch."""

    device_client_id: str = Field(..., max_length=128)
    session_id: str = Field(..., max_length=128)
    session_pulse: int
    mode: str = Field(..., max_length=32)
    action: str | None = Field(default=None, max_length=128)
    payload: dict = Field(default_factory=dict)
    org_id: str
    workspace_id: str
    user_id: int | None = None


class TelemetryBatchRead(BaseModel):
    """Telemetry batch response model."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    device_client_id: str
    session_id: str
    session_pulse: int
    mode: str
    action: str | None
    payload: dict
    org_id: str | UUID
    workspace_id: str | UUID
    created_at: datetime
    updated_at: datetime

    @field_validator("org_id", "workspace_id", mode="before")
    @classmethod
    def _normalize_uuid(cls, value: object) -> object:
        if isinstance(value, UUID):
            return str(value)
        return value
