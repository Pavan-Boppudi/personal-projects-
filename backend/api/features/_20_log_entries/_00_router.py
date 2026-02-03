"""Log entry endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from ...db._05_session import get_db
from ._01_schemas import LogEntryCreate, LogEntryRead
from ._02_service import (
    LogEntryConflictError,
    create_log_entry,
    delete_log_entry,
    get_log_entry,
    list_log_entries,
)

router = APIRouter(prefix="/log-entries", tags=["log-entries"])


@router.post("", response_model=LogEntryRead, status_code=status.HTTP_201_CREATED)
def create_log_entry_endpoint(
    payload: LogEntryCreate, db: Session = Depends(get_db)
) -> LogEntryRead:
    """Create a log entry."""

    try:
        entry = create_log_entry(db, payload)
    except LogEntryConflictError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    return LogEntryRead.model_validate(entry)


@router.get("", response_model=list[LogEntryRead])
def list_log_entries_endpoint(
    skip: int = 0, limit: int = 100, db: Session = Depends(get_db)
) -> list[LogEntryRead]:
    """List log entries with pagination."""

    return [LogEntryRead.model_validate(item) for item in list_log_entries(db, skip, limit)]


@router.get("/{entry_id}", response_model=LogEntryRead)
def get_log_entry_endpoint(entry_id: int, db: Session = Depends(get_db)) -> LogEntryRead:
    """Fetch a log entry by id."""

    entry = get_log_entry(db, entry_id)
    if not entry:
        raise HTTPException(status_code=404, detail="Log entry not found")
    return LogEntryRead.model_validate(entry)


@router.delete("/{entry_id}", status_code=status.HTTP_200_OK)
def delete_log_entry_endpoint(entry_id: int, db: Session = Depends(get_db)) -> None:
    """Delete a log entry by id."""

    entry = get_log_entry(db, entry_id)
    if not entry:
        raise HTTPException(status_code=404, detail="Log entry not found")
    delete_log_entry(db, entry)
    return Response(status_code=status.HTTP_200_OK)
