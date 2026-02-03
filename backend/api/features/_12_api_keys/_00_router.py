"""API key endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from ...db._05_session import get_db
from ._01_schemas import ApiKeyCreate, ApiKeyCreateResponse, ApiKeyRead
from ._02_service import (
    ApiKeyConflictError,
    create_api_key,
    delete_api_key,
    get_api_key,
    list_api_keys,
    revoke_api_key,
)

router = APIRouter(prefix="/api-keys", tags=["api-keys"])


@router.post("", response_model=ApiKeyCreateResponse, status_code=status.HTTP_201_CREATED)
def create_api_key_endpoint(
    payload: ApiKeyCreate, db: Session = Depends(get_db)
) -> ApiKeyCreateResponse:
    """Create a new API key and return the plaintext once."""

    try:
        api_key, plaintext = create_api_key(db, payload)
    except ApiKeyConflictError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    api_key_read = ApiKeyRead.model_validate(api_key)
    return ApiKeyCreateResponse(
        **api_key_read.model_dump(), api_key_plaintext=plaintext
    )


@router.get("", response_model=list[ApiKeyRead])
def list_api_keys_endpoint(
    skip: int = 0, limit: int = 100, db: Session = Depends(get_db)
) -> list[ApiKeyRead]:
    """List API keys with pagination."""

    return [ApiKeyRead.model_validate(item) for item in list_api_keys(db, skip, limit)]


@router.get("/{api_key_id}", response_model=ApiKeyRead)
def get_api_key_endpoint(api_key_id: int, db: Session = Depends(get_db)) -> ApiKeyRead:
    """Fetch an API key by id."""

    api_key = get_api_key(db, api_key_id)
    if not api_key:
        raise HTTPException(status_code=404, detail="API key not found")
    return ApiKeyRead.model_validate(api_key)


@router.post("/{api_key_id}/revoke", response_model=ApiKeyRead)
def revoke_api_key_endpoint(
    api_key_id: int, db: Session = Depends(get_db)
) -> ApiKeyRead:
    """Revoke an API key by id."""

    api_key = get_api_key(db, api_key_id)
    if not api_key:
        raise HTTPException(status_code=404, detail="API key not found")
    api_key = revoke_api_key(db, api_key)
    return ApiKeyRead.model_validate(api_key)


@router.delete("/{api_key_id}", status_code=status.HTTP_200_OK)
def delete_api_key_endpoint(api_key_id: int, db: Session = Depends(get_db)) -> None:
    """Delete an API key by id."""

    api_key = get_api_key(db, api_key_id)
    if not api_key:
        raise HTTPException(status_code=404, detail="API key not found")
    delete_api_key(db, api_key)
    return Response(status_code=status.HTTP_200_OK)
