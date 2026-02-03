"""Pydantic schemas for organizations."""

from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class OrgCreate(BaseModel):
    """Create organization payload."""

    org_uuid: str = Field(..., max_length=36)
    org_code: str = Field(..., max_length=64)
    org_name: str = Field(..., max_length=255)


class OrgUpdate(BaseModel):
    """Update organization payload."""

    org_code: str | None = Field(default=None, max_length=64)
    org_name: str | None = Field(default=None, max_length=255)


class OrgRead(BaseModel):
    """Organization response model."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    org_uuid: str
    org_code: str
    org_name: str
    created_at: datetime
    updated_at: datetime