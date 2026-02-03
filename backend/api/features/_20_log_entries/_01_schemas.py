"""Pydantic schemas for log entries."""

from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class LogEntryCreate(BaseModel):
    """Create log entry payload."""

    level: str = Field(..., max_length=32)
    message: str = Field(..., max_length=500)
    context: dict = Field(default_factory=dict)
    org_id: str
    workspace_id: str


class LogEntryRead(BaseModel):
    """Log entry response model."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    level: str
    message: str
    context: dict
    org_id: str
    workspace_id: str
    created_at: datetime
    updated_at: datetime