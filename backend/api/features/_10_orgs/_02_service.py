"""Organization data access layer."""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ...db.models import Org
from ._01_schemas import OrgCreate, OrgUpdate


class OrgServiceError(Exception):
    """Base error for organization operations."""


class OrgConflictError(OrgServiceError):
    """Raised when unique constraints are violated."""


def create_org(db: Session, payload: OrgCreate) -> Org:
    """Create and persist an organization."""

    org = Org(
        org_uuid=payload.org_uuid,
        org_code=payload.org_code,
        org_name=payload.org_name,
    )
    db.add(org)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise OrgConflictError("Organization already exists") from exc
    db.refresh(org)
    return org


def list_orgs(db: Session, skip: int, limit: int) -> list[Org]:
    """Return a page of organizations."""

    return list(db.execute(select(Org).offset(skip).limit(limit)).scalars())


def get_org(db: Session, org_id: str) -> Org | None:
    """Fetch an organization by UUID."""

    return db.execute(select(Org).where(Org.org_uuid == org_id)).scalar_one_or_none()


def update_org(db: Session, org: Org, payload: OrgUpdate) -> Org:
    """Update an organization."""

    if payload.org_code is not None:
        org.org_code = payload.org_code
    if payload.org_name is not None:
        org.org_name = payload.org_name
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise OrgConflictError("Organization update conflicts with existing data") from exc
    db.refresh(org)
    return org


def delete_org(db: Session, org: Org) -> None:
    """Delete an organization."""

    db.delete(org)
    db.commit()
