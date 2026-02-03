"""Pydantic schemas for metrics events."""

from __future__ import annotations

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator


class MetricsEventCreate(BaseModel):
    """Create metrics event payload."""

    name: str = Field(..., max_length=120)
    value: float
    tags: dict = Field(default_factory=dict)
    org_id: str
    workspace_id: str


class MetricsEventRead(BaseModel):
    """Metrics event response model."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    value: float
    tags: dict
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
