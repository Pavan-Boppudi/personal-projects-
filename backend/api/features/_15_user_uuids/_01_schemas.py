"""Pydantic schemas for user UUID mappings."""

from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class UserUUIDCreate(BaseModel):
    """Create user UUID mapping payload."""

    user_id: int
    user_uuid: str = Field(..., max_length=36)


class UserUUIDRead(BaseModel):
    """User UUID response model."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    user_uuid: str
    created_at: datetime
    updated_at: datetime
