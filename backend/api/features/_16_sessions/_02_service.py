"""Session data access layer."""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session as OrmSession

from ...db.models import Session
from ._01_schemas import SessionCreate, SessionUpdate


class SessionServiceError(Exception):
    """Base error for session operations."""


class SessionConflictError(SessionServiceError):
    """Raised when session uniqueness is violated."""


def create_session(db: OrmSession, payload: SessionCreate) -> Session:
    """Create a session record."""

    session = Session(
        session_id=payload.session_id,
        user_id=payload.user_id,
        org_id=payload.org_id,
        workspace_id=payload.workspace_id,
        started_at=payload.started_at,
        last_seen_at=payload.last_seen_at,
        session_metadata=payload.session_metadata,
    )
    db.add(session)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise SessionConflictError("Session already exists") from exc
    db.refresh(session)
    return session


def list_sessions(db: OrmSession, skip: int, limit: int) -> list[Session]:
    """Return a page of sessions."""

    return list(db.execute(select(Session).offset(skip).limit(limit)).scalars())


def get_session(db: OrmSession, session_id: int) -> Session | None:
    """Fetch a session by id."""

    return db.get(Session, session_id)


def update_session(
    db: OrmSession, session: Session, payload: SessionUpdate
) -> Session:
    """Update session metadata or last seen time."""

    if payload.last_seen_at is not None:
        session.last_seen_at = payload.last_seen_at
    if payload.session_metadata is not None:
        session.session_metadata = payload.session_metadata
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise SessionConflictError("Session update conflicts with existing data") from exc
    db.refresh(session)
    return session


def delete_session(db: OrmSession, session: Session) -> None:
    """Delete a session record."""

    db.delete(session)
    db.commit()
