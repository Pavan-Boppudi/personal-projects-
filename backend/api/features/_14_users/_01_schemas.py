"""Pydantic schemas for users."""

from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class UserCreate(BaseModel):
    """Create user payload."""

    user_id: str = Field(..., max_length=128)
    email: str = Field(..., max_length=255)
    phone_number: str = Field(..., max_length=32)
    display_name: str | None = Field(default=None, max_length=255)
    org_id: str
    workspace_id: str


class UserUpdate(BaseModel):
    """Update user payload."""

    display_name: str | None = Field(default=None, max_length=255)
    email: str | None = Field(default=None, max_length=255)
    phone_number: str | None = Field(default=None, max_length=32)


class UserRead(BaseModel):
    """User response model."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: str
    user_uuid: str
    email: str
    phone_number: str
    display_name: str | None
    org_id: str
    workspace_id: str
    created_at: datetime
    updated_at: datetime
