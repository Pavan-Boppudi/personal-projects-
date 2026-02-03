"""User endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from ...db._05_session import get_db
from ._01_schemas import UserCreate, UserRead, UserUpdate
from ._02_service import (
    UserConflictError,
    create_user,
    delete_user,
    get_user,
    list_users,
    update_user,
)

router = APIRouter(prefix="/users", tags=["users"])


@router.post("", response_model=UserRead, status_code=status.HTTP_201_CREATED)
def create_user_endpoint(payload: UserCreate, db: Session = Depends(get_db)) -> UserRead:
    """Create a user."""

    try:
        user = create_user(db, payload)
    except UserConflictError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    return UserRead.model_validate(user)


@router.get("", response_model=list[UserRead])
def list_users_endpoint(
    skip: int = 0, limit: int = 100, db: Session = Depends(get_db)
) -> list[UserRead]:
    """List users with pagination."""

    return [UserRead.model_validate(user) for user in list_users(db, skip, limit)]


@router.get("/{user_id}", response_model=UserRead)
def get_user_endpoint(user_id: int, db: Session = Depends(get_db)) -> UserRead:
    """Fetch a user by id."""

    user = get_user(db, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return UserRead.model_validate(user)


@router.put("/{user_id}", response_model=UserRead)
def update_user_endpoint(
    user_id: int, payload: UserUpdate, db: Session = Depends(get_db)
) -> UserRead:
    """Update a user by id."""

    user = get_user(db, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    try:
        user = update_user(db, user, payload)
    except UserConflictError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    return UserRead.model_validate(user)


@router.delete("/{user_id}", status_code=status.HTTP_200_OK)
def delete_user_endpoint(user_id: int, db: Session = Depends(get_db)) -> None:
    """Delete a user by id."""

    user = get_user(db, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    delete_user(db, user)
    return Response(status_code=status.HTTP_200_OK)
