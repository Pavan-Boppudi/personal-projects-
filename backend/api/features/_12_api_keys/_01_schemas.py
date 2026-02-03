"""Pydantic schemas for API keys."""

from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class ApiKeyCreate(BaseModel):
    """Create API key payload."""

    name: str = Field(..., max_length=120)
    org_id: str
    workspace_id: str | None = None
    key_metadata: dict = Field(default_factory=dict)


class ApiKeyRead(BaseModel):
    """API key response model."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    key_prefix: str
    key_hash: str
    key_metadata: dict
    org_id: str
    workspace_id: str | None
    created_at: datetime
    updated_at: datetime
    revoked_at: datetime | None


class ApiKeyCreateResponse(ApiKeyRead):
    """API key response including the plaintext key for initial creation."""

    api_key_plaintext: str


class ApiKeyRevoke(BaseModel):
    """Payload to revoke an API key."""

    revoked: bool = True