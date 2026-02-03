"""Readiness check endpoint."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from ...db._05_session import get_db

router = APIRouter(tags=["health"])


@router.get("/ready", summary="Readiness check")
def readiness_check(db: Session = Depends(get_db)) -> dict:
    """Verify database connectivity and readiness."""

    db.execute(text("SELECT 1"))
    return {"status": "ready"}
