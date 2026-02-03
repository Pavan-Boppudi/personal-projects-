"""User UUID data access layer."""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ...db.models import UserUUID
from ._01_schemas import UserUUIDCreate


class UserUUIDServiceError(Exception):
    """Base error for user UUID operations."""


class UserUUIDConflictError(UserUUIDServiceError):
    """Raised when UUID uniqueness is violated."""


def create_user_uuid(db: Session, payload: UserUUIDCreate) -> UserUUID:
    """Create a user UUID mapping."""

    mapping = UserUUID(user_id=payload.user_id, user_uuid=payload.user_uuid)
    db.add(mapping)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise UserUUIDConflictError("User UUID already exists") from exc
    db.refresh(mapping)
    return mapping


def list_user_uuids(db: Session, skip: int, limit: int) -> list[UserUUID]:
    """Return a page of user UUID mappings."""

    return list(db.execute(select(UserUUID).offset(skip).limit(limit)).scalars())


def get_user_uuid(db: Session, mapping_id: int) -> UserUUID | None:
    """Fetch a user UUID mapping by id."""

    return db.get(UserUUID, mapping_id)


def delete_user_uuid(db: Session, mapping: UserUUID) -> None:
    """Delete a user UUID mapping."""

    db.delete(mapping)
    db.commit()
