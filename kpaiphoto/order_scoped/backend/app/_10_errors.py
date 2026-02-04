"""Exception handlers.

Best practices:
- Return stable machine-readable `code` values.
- Avoid leaking internals in 500s.
- Keep handler registration centralized.
"""

from __future__ import annotations

import logging

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from backend.domain.errors._00_api_error import ApiError


logger = logging.getLogger(__name__)


def add_exception_handlers(app: FastAPI) -> None:
    """Register exception handlers on the app."""

    @app.exception_handler(ApiError)
    async def api_error_handler(request: Request, exc: ApiError):
        payload = {
            "error_code": exc.error_code,
            "message": exc.message,
            "request_id": getattr(getattr(request, "state", None), "request_id", None),
        }
        if exc.details:
            payload["details"] = exc.details
        resp = JSONResponse(status_code=exc.http_status, content=payload)
        rid = payload.get("request_id")
        if rid:
            resp.headers["x-request-id"] = rid
        return resp

    @app.exception_handler(Exception)
    async def unhandled_exception_handler(request: Request, exc: Exception):
        logger.exception("unhandled_exception", exc_info=exc)
        rid = getattr(getattr(request, "state", None), "request_id", None)
        resp = JSONResponse(
            status_code=500,
            content={
                "error_code": "INTERNAL_ERROR",
                "message": "An unexpected error occurred.",
                "request_id": rid,
            },
        )
        if rid:
            resp.headers["x-request-id"] = rid
        return resp
