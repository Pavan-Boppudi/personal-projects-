"""Session management and FastAPI dependencies."""

from __future__ import annotations

from typing import Generator

from fastapi import Request
from sqlalchemy.orm import Session, sessionmaker


def build_sessionmaker(engine) -> sessionmaker:
    """Create a sessionmaker bound to the provided engine."""

    return sessionmaker(bind=engine, autoflush=False, autocommit=False)


def get_db(request: Request) -> Generator[Session, None, None]:
    """Yield a database session from the app state."""

    session_local: sessionmaker = request.app.state.sessionmaker
    db = session_local()
    try:
        yield db
    finally:
        db.close()
