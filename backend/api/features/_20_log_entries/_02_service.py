"""Log entry data access layer."""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ...db.models import LogEntry
from ._01_schemas import LogEntryCreate


class LogEntryServiceError(Exception):
    """Base error for log entry operations."""


class LogEntryConflictError(LogEntryServiceError):
    """Raised when log entry creation conflicts."""


def create_log_entry(db: Session, payload: LogEntryCreate) -> LogEntry:
    """Create a log entry."""

    entry = LogEntry(
        level=payload.level,
        message=payload.message,
        context=payload.context,
        org_id=payload.org_id,
        workspace_id=payload.workspace_id,
    )
    db.add(entry)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise LogEntryConflictError("Log entry conflict") from exc
    db.refresh(entry)
    return entry


def list_log_entries(db: Session, skip: int, limit: int) -> list[LogEntry]:
    """Return a page of log entries."""

    return list(db.execute(select(LogEntry).offset(skip).limit(limit)).scalars())


def get_log_entry(db: Session, entry_id: int) -> LogEntry | None:
    """Fetch a log entry by id."""

    return db.get(LogEntry, entry_id)


def delete_log_entry(db: Session, entry: LogEntry) -> None:
    """Delete a log entry."""

    db.delete(entry)
    db.commit()
