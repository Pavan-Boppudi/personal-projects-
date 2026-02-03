"""Qdrant admin schemas."""

from __future__ import annotations

from pydantic import BaseModel, Field


class QdrantEnsureRequest(BaseModel):
    """Request to ensure Qdrant collection exists."""

    vector_dim: int = Field(default=256, description="Vector size for the collection.")


class QdrantEnsureResponse(BaseModel):
    """Response for Qdrant collection ensure."""

    collection: str
    vector_dim: int
    status: str


class QdrantUserRequest(BaseModel):
    """Request to target a user in Qdrant."""

    org_id: str
    workspace_id: str
    vector_type: str | None = None  # keyboard|mouse or None for all


class QdrantRehydrateResponse(BaseModel):
    """Response for rehydrating vectors into Qdrant."""

    status: str
    keyboard_upserts: int
    mouse_upserts: int