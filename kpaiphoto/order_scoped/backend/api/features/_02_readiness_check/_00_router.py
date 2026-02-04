"""Readiness routes."""

from __future__ import annotations

from fastapi import APIRouter

router = APIRouter(tags=["readiness"])


@router.get("/ready")
def ready():
    """Readiness endpoint.

For Kubernetes:
- Used by readiness probes.
- Should check dependencies required to serve real traffic (DB connectivity, etc.).
"""
    return {"status": "ok", "ready": True}
