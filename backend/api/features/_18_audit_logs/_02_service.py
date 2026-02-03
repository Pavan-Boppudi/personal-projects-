"""Audit log data access layer."""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ...db.models import AuditLog
from ._01_schemas import AuditLogCreate


class AuditLogServiceError(Exception):
    """Base error for audit log operations."""


class AuditLogConflictError(AuditLogServiceError):
    """Raised when audit log creation conflicts."""


def create_audit_log(db: Session, payload: AuditLogCreate) -> AuditLog:
    """Create an audit log entry."""

    entry = AuditLog(
        action=payload.action,
        entity_type=payload.entity_type,
        entity_id=payload.entity_id,
        audit_metadata=payload.metadata,
        org_id=payload.org_id,
        workspace_id=payload.workspace_id,
        actor_user_id=payload.actor_user_id,
    )
    db.add(entry)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise AuditLogConflictError("Audit log conflict") from exc
    db.refresh(entry)
    return entry


def list_audit_logs(db: Session, skip: int, limit: int) -> list[AuditLog]:
    """Return a page of audit logs."""

    return list(db.execute(select(AuditLog).offset(skip).limit(limit)).scalars())


def get_audit_log(db: Session, log_id: int) -> AuditLog | None:
    """Fetch an audit log by id."""

    return db.get(AuditLog, log_id)


def delete_audit_log(db: Session, entry: AuditLog) -> None:
    """Delete an audit log entry."""

    db.delete(entry)
    db.commit()
