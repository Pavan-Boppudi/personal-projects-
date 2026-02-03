"""User data access layer."""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ...db.models import User
from ...core._45_identity import generate_user_uuid
from ._01_schemas import UserCreate, UserUpdate


class UserServiceError(Exception):
    """Base error for user operations."""


class UserConflictError(UserServiceError):
    """Raised when user uniqueness is violated."""


def create_user(db: Session, payload: UserCreate) -> User:
    """Create a user record."""

    user = User(
        user_id=payload.user_id,
        user_uuid=generate_user_uuid(
            payload.org_id,
            payload.workspace_id,
            payload.user_id,
        ),
        display_name=payload.display_name,
        email=payload.email,
        phone_number=payload.phone_number,
        org_id=payload.org_id,
        workspace_id=payload.workspace_id,
    )
    db.add(user)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise UserConflictError("User already exists") from exc
    db.refresh(user)
    return user


def list_users(db: Session, skip: int, limit: int) -> list[User]:
    """Return a page of users."""

    return list(db.execute(select(User).offset(skip).limit(limit)).scalars())


def get_user(db: Session, user_id: int) -> User | None:
    """Fetch a user by id."""

    return db.get(User, user_id)


def update_user(db: Session, user: User, payload: UserUpdate) -> User:
    """Update a user record."""

    if payload.display_name is not None:
        user.display_name = payload.display_name
    if payload.email is not None:
        user.email = payload.email
    if payload.phone_number is not None:
        user.phone_number = payload.phone_number
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise UserConflictError("User update conflicts with existing data") from exc
    db.refresh(user)
    return user


def delete_user(db: Session, user: User) -> None:
    """Delete a user record."""

    db.delete(user)
    db.commit()
