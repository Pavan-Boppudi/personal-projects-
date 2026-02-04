"""Response models for the image pipeline endpoint."""

from __future__ import annotations

from typing import Any

from pydantic import BaseModel, Field


class PipelineStepResult(BaseModel):
    name: str
    ok: bool
    details: dict[str, Any] = Field(default_factory=dict)


class ProcessImageResponse(BaseModel):
    filename: str
    content_type: str | None = None
    size_bytes: int
    steps: list[PipelineStepResult]

