"""Session pulse data access layer."""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ...db.models import SessionPulse
from ._01_schemas import SessionPulseCreate


class SessionPulseServiceError(Exception):
    """Base error for session pulse operations."""


class SessionPulseConflictError(SessionPulseServiceError):
    """Raised when session pulse creation conflicts."""


def create_session_pulse(db: Session, payload: SessionPulseCreate) -> SessionPulse:
    """Create a session pulse entry."""

    pulse = SessionPulse(
        session_id=payload.session_id,
        event_type=payload.event_type,
        pulse_payload=payload.pulse_payload,
    )
    db.add(pulse)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise SessionPulseConflictError("Session pulse conflict") from exc
    db.refresh(pulse)
    return pulse


def list_session_pulses(db: Session, skip: int, limit: int) -> list[SessionPulse]:
    """Return a page of session pulses."""

    return list(db.execute(select(SessionPulse).offset(skip).limit(limit)).scalars())


def get_session_pulse(db: Session, pulse_id: int) -> SessionPulse | None:
    """Fetch a session pulse by id."""

    return db.get(SessionPulse, pulse_id)


def delete_session_pulse(db: Session, pulse: SessionPulse) -> None:
    """Delete a session pulse entry."""

    db.delete(pulse)
    db.commit()
