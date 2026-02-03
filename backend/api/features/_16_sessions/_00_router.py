"""Session endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from ...db._05_session import get_db
from ._01_schemas import SessionCreate, SessionRead, SessionUpdate
from ._02_service import (
    SessionConflictError,
    create_session,
    delete_session,
    get_session,
    list_sessions,
    update_session,
)

router = APIRouter(prefix="/sessions", tags=["sessions"])


@router.post("", response_model=SessionRead, status_code=status.HTTP_201_CREATED)
def create_session_endpoint(
    payload: SessionCreate, db: Session = Depends(get_db)
) -> SessionRead:
    """Create a session."""

    try:
        session = create_session(db, payload)
    except SessionConflictError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    return SessionRead.model_validate(session)


@router.get("", response_model=list[SessionRead])
def list_sessions_endpoint(
    skip: int = 0, limit: int = 100, db: Session = Depends(get_db)
) -> list[SessionRead]:
    """List sessions with pagination."""

    return [SessionRead.model_validate(item) for item in list_sessions(db, skip, limit)]


@router.get("/{session_id}", response_model=SessionRead)
def get_session_endpoint(session_id: int, db: Session = Depends(get_db)) -> SessionRead:
    """Fetch a session by id."""

    session = get_session(db, session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    return SessionRead.model_validate(session)


@router.put("/{session_id}", response_model=SessionRead)
def update_session_endpoint(
    session_id: int, payload: SessionUpdate, db: Session = Depends(get_db)
) -> SessionRead:
    """Update a session by id."""

    session = get_session(db, session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    try:
        session = update_session(db, session, payload)
    except SessionConflictError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    return SessionRead.model_validate(session)


@router.delete("/{session_id}", status_code=status.HTTP_200_OK)
def delete_session_endpoint(session_id: int, db: Session = Depends(get_db)) -> None:
    """Delete a session by id."""

    session = get_session(db, session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    delete_session(db, session)
    return Response(status_code=status.HTTP_200_OK)
