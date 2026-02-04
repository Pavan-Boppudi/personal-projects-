"""Analysis lifecycle types."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Literal


AnalysisStatus = Literal["queued", "running", "completed", "failed"]


@dataclass(frozen=True)
class AnalysisInputRef:
    source: Literal["upload", "url"]
    filename: str
    content_type: str | None
    stored_path: str
    context: dict[str, Any] | None


@dataclass
class AnalysisRecord:
    analysis_id: str
    tenant_id: str
    workflow_id: str
    status: AnalysisStatus
    created_at_unix: float
    updated_at_unix: float
    input_ref: AnalysisInputRef
    result: dict[str, Any] | None = None
    failure: dict[str, Any] | None = None

