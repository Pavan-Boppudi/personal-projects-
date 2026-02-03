"""Pydantic schemas for keyboard vectorization."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field


class KeyboardVectorRequest(BaseModel):
    """Request to compute a keyboard behavioral vector."""

    session_id: str = Field(..., max_length=128)
    org_id: str
    workspace_id: str
    session_pulse: int | None = None
    user_id: int | None = None
    keyboard_alpha_id: int | None = None
    vector_dim: Literal[128, 256] = Field(default=256)
    update_profiles: bool = Field(
        default=True,
        description="When false, skip profile/cluster updates (e.g., non-successful sessions).",
    )


class KeyboardVectorResponse(BaseModel):
    """Keyboard vectorization response."""

    status: str
    vector_id: int | None
    vector_dim: int
    model_version: str
    feature_version: str
    vector: list[float]
    quality: dict
    features: dict
    learning: dict | None = None