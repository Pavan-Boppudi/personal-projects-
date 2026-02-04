"""Error handler registration."""

from __future__ import annotations

import logging

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from ..domain.errors._00_api_error import ApiError

logger = logging.getLogger(__name__)


def register_error_handlers(app: FastAPI) -> None:
    """Register global error handlers for the API."""

    @app.exception_handler(ApiError)
    async def _api_error_handler(request: Request, exc: ApiError):
        payload = {
            "error_code": exc.error_code,
            "message": exc.message,
            "request_id": getattr(getattr(request, "state", None), "request_id", None),
        }
        if exc.details:
            payload["details"] = exc.details
        response = JSONResponse(status_code=exc.http_status, content=payload)
        request_id = payload.get("request_id")
        if request_id:
            response.headers["x-request-id"] = request_id
        return response

    @app.exception_handler(Exception)
    async def _unhandled_exception(request: Request, exc: Exception):
        logger.exception("Unhandled error on %s", request.url.path)
        request_id = getattr(getattr(request, "state", None), "request_id", None)
        response = JSONResponse(
            status_code=500,
            content={
                "error_code": "INTERNAL_ERROR",
                "message": "Unexpected server error",
                "request_id": request_id,
            },
        )
        if request_id:
            response.headers["x-request-id"] = request_id
        return response
