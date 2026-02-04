"""Metrics endpoint for Prometheus."""

from __future__ import annotations

from fastapi import APIRouter, Response
from prometheus_client import CONTENT_TYPE_LATEST, generate_latest

router = APIRouter(tags=["metrics"])


@router.get("/metrics")
def metrics() -> Response:
    """Expose Prometheus metrics.

Notes:
- Keep this endpoint lightweight.
- Consider protecting it (network policy / auth) depending on your environment.
"""
    return Response(content=generate_latest(), media_type=CONTENT_TYPE_LATEST)
