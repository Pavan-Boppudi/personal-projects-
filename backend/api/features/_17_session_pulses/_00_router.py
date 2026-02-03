"""Session pulse endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from ...db._05_session import get_db
from ._01_schemas import SessionPulseCreate, SessionPulseRead
from ._02_service import (
    SessionPulseConflictError,
    create_session_pulse,
    delete_session_pulse,
    get_session_pulse,
    list_session_pulses,
)

router = APIRouter(prefix="/session-pulses", tags=["session-pulses"])


@router.post("", response_model=SessionPulseRead, status_code=status.HTTP_201_CREATED)
def create_session_pulse_endpoint(
    payload: SessionPulseCreate, db: Session = Depends(get_db)
) -> SessionPulseRead:
    """Create a session pulse entry."""

    try:
        pulse = create_session_pulse(db, payload)
    except SessionPulseConflictError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    return SessionPulseRead.model_validate(pulse)


@router.get("", response_model=list[SessionPulseRead])
def list_session_pulses_endpoint(
    skip: int = 0, limit: int = 100, db: Session = Depends(get_db)
) -> list[SessionPulseRead]:
    """List session pulses with pagination."""

    return [SessionPulseRead.model_validate(item) for item in list_session_pulses(db, skip, limit)]


@router.get("/{pulse_id}", response_model=SessionPulseRead)
def get_session_pulse_endpoint(
    pulse_id: int, db: Session = Depends(get_db)
) -> SessionPulseRead:
    """Fetch a session pulse by id."""

    pulse = get_session_pulse(db, pulse_id)
    if not pulse:
        raise HTTPException(status_code=404, detail="Session pulse not found")
    return SessionPulseRead.model_validate(pulse)


@router.delete("/{pulse_id}", status_code=status.HTTP_200_OK)
def delete_session_pulse_endpoint(pulse_id: int, db: Session = Depends(get_db)) -> None:
    """Delete a session pulse by id."""

    pulse = get_session_pulse(db, pulse_id)
    if not pulse:
        raise HTTPException(status_code=404, detail="Session pulse not found")
    delete_session_pulse(db, pulse)
    return Response(status_code=status.HTTP_200_OK)
