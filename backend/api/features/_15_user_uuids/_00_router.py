"""User UUID endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from ...db._05_session import get_db
from ._01_schemas import UserUUIDCreate, UserUUIDRead
from ._02_service import (
    UserUUIDConflictError,
    create_user_uuid,
    delete_user_uuid,
    get_user_uuid,
    list_user_uuids,
)

router = APIRouter(prefix="/user-uuids", tags=["user-uuids"])


@router.post("", response_model=UserUUIDRead, status_code=status.HTTP_201_CREATED)
def create_user_uuid_endpoint(
    payload: UserUUIDCreate, db: Session = Depends(get_db)
) -> UserUUIDRead:
    """Create a user UUID mapping."""

    try:
        mapping = create_user_uuid(db, payload)
    except UserUUIDConflictError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    return UserUUIDRead.model_validate(mapping)


@router.get("", response_model=list[UserUUIDRead])
def list_user_uuids_endpoint(
    skip: int = 0, limit: int = 100, db: Session = Depends(get_db)
) -> list[UserUUIDRead]:
    """List user UUID mappings with pagination."""

    return [UserUUIDRead.model_validate(item) for item in list_user_uuids(db, skip, limit)]


@router.get("/{mapping_id}", response_model=UserUUIDRead)
def get_user_uuid_endpoint(
    mapping_id: int, db: Session = Depends(get_db)
) -> UserUUIDRead:
    """Fetch a user UUID mapping by id."""

    mapping = get_user_uuid(db, mapping_id)
    if not mapping:
        raise HTTPException(status_code=404, detail="User UUID mapping not found")
    return UserUUIDRead.model_validate(mapping)


@router.delete("/{mapping_id}", status_code=status.HTTP_200_OK)
def delete_user_uuid_endpoint(mapping_id: int, db: Session = Depends(get_db)) -> None:
    """Delete a user UUID mapping by id."""

    mapping = get_user_uuid(db, mapping_id)
    if not mapping:
        raise HTTPException(status_code=404, detail="User UUID mapping not found")
    delete_user_uuid(db, mapping)
    return Response(status_code=status.HTTP_200_OK)
