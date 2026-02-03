"""API key data access layer."""

from __future__ import annotations

import hashlib
import secrets
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ...db.models import ApiKey
from ._01_schemas import ApiKeyCreate


class ApiKeyServiceError(Exception):
    """Base error for API key operations."""


class ApiKeyConflictError(ApiKeyServiceError):
    """Raised when API key creation conflicts."""


def _generate_api_key() -> tuple[str, str, str]:
    """Generate a new API key and return (plaintext, prefix, hash)."""

    plaintext = secrets.token_urlsafe(32)
    prefix = plaintext[:8]
    key_hash = hashlib.sha256(plaintext.encode("utf-8")).hexdigest()
    return plaintext, prefix, key_hash


def create_api_key(db: Session, payload: ApiKeyCreate) -> tuple[ApiKey, str]:
    """Create a new API key and return plaintext once."""

    plaintext, prefix, key_hash = _generate_api_key()
    api_key = ApiKey(
        name=payload.name,
        key_prefix=prefix,
        key_hash=key_hash,
        key_metadata=payload.key_metadata,
        org_id=payload.org_id,
        workspace_id=payload.workspace_id,
    )
    db.add(api_key)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise ApiKeyConflictError("API key conflict") from exc
    db.refresh(api_key)
    return api_key, plaintext


def list_api_keys(db: Session, skip: int, limit: int) -> list[ApiKey]:
    """Return a page of API keys."""

    return list(db.execute(select(ApiKey).offset(skip).limit(limit)).scalars())


def get_api_key(db: Session, api_key_id: int) -> ApiKey | None:
    """Fetch an API key by id."""

    return db.get(ApiKey, api_key_id)


def revoke_api_key(db: Session, api_key: ApiKey) -> ApiKey:
    """Mark an API key as revoked."""

    api_key.revoked_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(api_key)
    return api_key


def delete_api_key(db: Session, api_key: ApiKey) -> None:
    """Delete an API key record."""

    db.delete(api_key)
    db.commit()
