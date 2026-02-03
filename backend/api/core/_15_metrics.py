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
