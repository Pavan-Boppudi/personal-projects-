"""Application middleware wiring."""

from __future__ import annotations

from uuid import uuid4

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware

from ..api.core._00_settings import Settings
from ..api.core._05_logging import set_request_id
from ..api.core._10_rate_limit import RateLimitMiddleware
from ..api.core._15_metrics import metrics_middleware


def register_middlewares(app: FastAPI, settings: Settings) -> None:
    """Register middleware stack for the application."""

    excluded_paths = {
        f"{settings.api_v1_prefix}/health",
        f"{settings.api_v1_prefix}/ready",
        "/metrics",
    }

    @app.middleware("http")
    async def _request_id_middleware(request: Request, call_next):
        request_id = request.headers.get(settings.request_id_header) or str(uuid4())
        set_request_id(request_id)
        request.state.request_id = request_id
        response = await call_next(request)
        response.headers[settings.request_id_header] = request_id
        return response

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_allow_origins,
        allow_credentials=False,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.middleware("http")(metrics_middleware())
    app.add_middleware(
        RateLimitMiddleware,
        requests_per_minute=settings.rate_limit_per_minute,
        excluded_paths=excluded_paths,
    )
