"""Audit log endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from ...db._05_session import get_db
from ._01_schemas import AuditLogCreate, AuditLogRead
from ._02_service import (
    AuditLogConflictError,
    create_audit_log,
    delete_audit_log,
    get_audit_log,
    list_audit_logs,
)

router = APIRouter(prefix="/audit-logs", tags=["audit-logs"])


@router.post("", response_model=AuditLogRead, status_code=status.HTTP_201_CREATED)
def create_audit_log_endpoint(
    payload: AuditLogCreate, db: Session = Depends(get_db)
) -> AuditLogRead:
    """Create an audit log entry."""

    try:
        entry = create_audit_log(db, payload)
    except AuditLogConflictError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    return AuditLogRead.model_validate(entry)


@router.get("", response_model=list[AuditLogRead])
def list_audit_logs_endpoint(
    skip: int = 0, limit: int = 100, db: Session = Depends(get_db)
) -> list[AuditLogRead]:
    """List audit logs with pagination."""

    return [AuditLogRead.model_validate(item) for item in list_audit_logs(db, skip, limit)]


@router.get("/{log_id}", response_model=AuditLogRead)
def get_audit_log_endpoint(log_id: int, db: Session = Depends(get_db)) -> AuditLogRead:
    """Fetch an audit log by id."""

    entry = get_audit_log(db, log_id)
    if not entry:
        raise HTTPException(status_code=404, detail="Audit log not found")
    return AuditLogRead.model_validate(entry)


@router.delete("/{log_id}", status_code=status.HTTP_200_OK)
def delete_audit_log_endpoint(log_id: int, db: Session = Depends(get_db)) -> None:
    """Delete an audit log by id."""

    entry = get_audit_log(db, log_id)
    if not entry:
        raise HTTPException(status_code=404, detail="Audit log not found")
    delete_audit_log(db, entry)
    return Response(status_code=status.HTTP_200_OK)
