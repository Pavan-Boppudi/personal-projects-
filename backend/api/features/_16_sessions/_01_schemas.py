"""Pydantic schemas for sessions."""

from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class SessionCreate(BaseModel):
    """Create session payload."""

    session_id: str = Field(..., max_length=128)
    user_id: int
    org_id: str
    workspace_id: str
    started_at: datetime | None = None
    last_seen_at: datetime | None = None
    session_metadata: dict = Field(default_factory=dict)


class SessionUpdate(BaseModel):
    """Update session payload."""

    last_seen_at: datetime | None = None
    session_metadata: dict | None = None


class SessionRead(BaseModel):
    """Session response model."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    session_id: str
    user_id: int
    org_id: str
    workspace_id: str
    started_at: datetime | None
    last_seen_at: datetime | None
    session_metadata: dict
    created_at: datetime
    updated_at: datetime