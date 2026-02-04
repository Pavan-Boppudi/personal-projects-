"""Application middleware.

Keep middleware here (not scattered across routers/features) so cross-cutting behavior is
obvious and easy to audit.
"""

from __future__ import annotations

import logging
import time
import uuid

from fastapi import FastAPI, Request

from backend.api.core._15_metrics import observe_http_request


logger = logging.getLogger(__name__)


def add_middlewares(app: FastAPI) -> None:
    """Register middlewares on the app."""

    @app.middleware("http")
    async def request_id_timing_and_metrics(request: Request, call_next):
        request_id = request.headers.get("x-request-id") or str(uuid.uuid4())
        request.state.request_id = request_id
        start = time.perf_counter()

        response = await call_next(request)

        duration_ms = (time.perf_counter() - start) * 1000
        observe_http_request(
            method=request.method,
            path=request.url.path,
            status_code=response.status_code,
            duration_seconds=duration_ms / 1000,
        )
        logger.info(
            "request_complete",
            extra={
                "request_id": request_id,
                "method": request.method,
                "path": request.url.path,
                "duration_ms": round(duration_ms, 2),
            },
        )

        response.headers["x-request-id"] = request_id
        return response
