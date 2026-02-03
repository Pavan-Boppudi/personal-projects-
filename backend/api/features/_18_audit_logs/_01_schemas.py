"""Pydantic schemas for audit logs."""

from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class AuditLogCreate(BaseModel):
    """Create audit log payload."""

    action: str = Field(..., max_length=120)
    entity_type: str = Field(..., max_length=120)
    entity_id: str = Field(..., max_length=128)
    metadata: dict = Field(default_factory=dict)
    org_id: str
    workspace_id: str
    actor_user_id: int | None = None


class AuditLogRead(BaseModel):
    """Audit log response model."""

    model_config = ConfigDict(from_attributes=True, populate_by_name=True)

    id: int
    action: str
    entity_type: str
    entity_id: str
    metadata: dict = Field(
        validation_alias="audit_metadata", serialization_alias="metadata"
    )
    org_id: str
    workspace_id: str
    actor_user_id: int | None
    created_at: datetime
    updated_at: datetime