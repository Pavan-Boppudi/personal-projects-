"""Context JSON validation (bounded, deterministic)."""

from __future__ import annotations

import json
from typing import Any

from backend.domain.errors._00_api_error import ApiError
from backend.domain.errors import _10_error_codes as codes


def parse_context_json(*, raw: str | None, max_bytes: int) -> dict[str, Any] | None:
    if raw is None:
        return None
    if len(raw.encode("utf-8")) > max_bytes:
        raise ApiError(http_status=400, error_code=codes.CONTEXT_TOO_LARGE, message="Context is too large.")
    try:
        value = json.loads(raw)
    except Exception as e:  # noqa: BLE001 - client error mapping
        raise ApiError(http_status=400, error_code=codes.INVALID_CONTEXT_JSON, message="Invalid context JSON.") from e
    if not isinstance(value, dict):
        raise ApiError(http_status=400, error_code=codes.INVALID_CONTEXT_JSON, message="Context must be a JSON object.")
    return value

