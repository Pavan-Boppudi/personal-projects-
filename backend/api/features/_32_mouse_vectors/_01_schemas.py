"""Pydantic schemas for mouse vectorization."""

from __future__ import annotations

from pydantic import BaseModel, Field


class MouseVectorRequest(BaseModel):
    """Request to compute and store a mouse behavior vector."""

    session_id: str = Field(..., max_length=128)
    org_id: str
    workspace_id: str
    user_id: int | None = None
    session_pulse: int | None = None
    mouse_alpha_id: int | None = None
    vector_dim: int | None = Field(default=256, description="128 or 256")
    profile_scope: str | None = Field(default="global")
    day_type: str | None = None
    time_bucket: str | None = None
    include_vector: bool = False
    update_profiles: bool = Field(
        default=True,
        description="When false, skip profile/cluster updates (e.g., non-successful sessions).",
    )


class MouseVectorResponse(BaseModel):
    """Mouse vectorization response."""

    status: str
    vector_id: int | None
    vector_dim: int
    model_version: str
    feature_version: str
    sample_count: int
    components: dict
    vector: list[float] | None = None
    learning: dict | None = None