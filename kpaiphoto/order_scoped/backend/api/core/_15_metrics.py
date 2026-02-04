"""Prometheus metrics helpers.

This module provides minimal, production-friendly primitives:
- A histogram for HTTP request latency
- A counter for HTTP requests by method/path/status

Expose these via `/metrics` (see the metrics feature router).
"""

from __future__ import annotations

from prometheus_client import Counter, Histogram


HTTP_REQUESTS_TOTAL = Counter(
    "http_requests_total",
    "Total HTTP requests",
    labelnames=("method", "path", "status_code"),
)

HTTP_REQUEST_DURATION_SECONDS = Histogram(
    "http_request_duration_seconds",
    "HTTP request duration in seconds",
    labelnames=("method", "path", "status_code"),
    buckets=(0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10),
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


def observe_http_request(*, method: str, path: str, status_code: int, duration_seconds: float) -> None:
    """Record request count and latency."""
    sc = str(int(status_code))
    HTTP_REQUESTS_TOTAL.labels(method=method, path=path, status_code=sc).inc()
    HTTP_REQUEST_DURATION_SECONDS.labels(method=method, path=path, status_code=sc).observe(duration_seconds)




def observe_analysis_stage(*, stage: str, duration_seconds: float) -> None:
    ANALYSIS_STAGE_DURATION_SECONDS.labels(stage=stage).observe(duration_seconds)


def observe_analysis_total(*, duration_seconds: float) -> None:
    ANALYSIS_TOTAL_DURATION_SECONDS.observe(duration_seconds)
