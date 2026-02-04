"""API-safe error type (client-facing)."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any


@dataclass(frozen=True)
class ApiError(Exception):
    http_status: int
    error_code: str
    message: str
    details: dict[str, Any] | None = None

