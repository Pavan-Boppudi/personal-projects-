"""Health routes (liveness)."""

from __future__ import annotations

from fastapi import APIRouter

router = APIRouter(tags=["health"])


@router.get("/health")
def health():
    """Liveness endpoint.

For Kubernetes:
- Used by liveness probes.
- Should NOT depend on external systems (DB, downstream APIs).
"""
    return {"status": "ok", "service": "ordered-backend"}
