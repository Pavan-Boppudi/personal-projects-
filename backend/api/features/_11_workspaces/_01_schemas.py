"""Pydantic schemas for workspaces."""

from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class WorkspaceCreate(BaseModel):
    """Create workspace payload."""

    workspace_uuid: str = Field(..., max_length=36)
    workspace_name: str = Field(..., max_length=255)
    org_id: str


class WorkspaceUpdate(BaseModel):
    """Update workspace payload."""

    workspace_name: str | None = Field(default=None, max_length=255)


class WorkspaceRead(BaseModel):
    """Workspace response model."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    workspace_uuid: str
    workspace_name: str
    org_id: str
    created_at: datetime
    updated_at: datetime