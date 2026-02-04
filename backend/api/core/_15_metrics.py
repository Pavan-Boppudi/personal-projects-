"""Prometheus metrics helpers."""

from __future__ import annotations

import time
from typing import Callable

from fastapi import Request
from prometheus_client import Counter, Histogram

REQUEST_COUNT = Counter(
    "http_requests_total",
    "Total HTTP requests",
    ["method", "path", "status"],
)
REQUEST_LATENCY = Histogram(
    "http_request_duration_seconds",
    "HTTP request latency in seconds",
    ["method", "path"],
)

ANALYSIS_STAGE_DURATION_SECONDS = Histogram(
    "analysis_stage_duration_seconds",
    "Analysis pipeline stage duration in seconds",
    labelnames=("stage",),
    buckets=(0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10, 20, 30),
)

ANALYSIS_TOTAL_DURATION_SECONDS = Histogram(
    "analysis_total_duration_seconds",
    "Total analysis duration in seconds",
    buckets=(0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10, 20, 30),
)


def metrics_middleware() -> Callable:
    """Create middleware to capture request counts and latency."""

    async def _middleware(request: Request, call_next):
        start = time.time()
        response = await call_next(request)
        duration = time.time() - start
        REQUEST_COUNT.labels(
            method=request.method, path=request.url.path, status=response.status_code
        ).inc()
        REQUEST_LATENCY.labels(method=request.method, path=request.url.path).observe(
            duration
        )
        return response

    return _middleware


def observe_http_request(*, method: str, path: str, status_code: int, duration_seconds: float) -> None:
    REQUEST_COUNT.labels(method=method, path=path, status=status_code).inc()
    REQUEST_LATENCY.labels(method=method, path=path).observe(duration_seconds)


def observe_analysis_stage(*, stage: str, duration_seconds: float) -> None:
    ANALYSIS_STAGE_DURATION_SECONDS.labels(stage=stage).observe(duration_seconds)


def observe_analysis_total(*, duration_seconds: float) -> None:
    ANALYSIS_TOTAL_DURATION_SECONDS.observe(duration_seconds)
