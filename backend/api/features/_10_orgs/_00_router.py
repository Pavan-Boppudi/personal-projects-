"""Organization endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from ...db._05_session import get_db
from ._01_schemas import OrgCreate, OrgRead, OrgUpdate
from ._02_service import OrgConflictError, create_org, delete_org, get_org, list_orgs, update_org

router = APIRouter(prefix="/orgs", tags=["orgs"])


@router.post("", response_model=OrgRead, status_code=status.HTTP_201_CREATED)
def create_org_endpoint(payload: OrgCreate, db: Session = Depends(get_db)) -> OrgRead:
    """Create a new organization."""

    try:
        org = create_org(db, payload)
    except OrgConflictError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    return OrgRead.model_validate(org)


@router.get("", response_model=list[OrgRead])
def list_orgs_endpoint(
    skip: int = 0, limit: int = 100, db: Session = Depends(get_db)
) -> list[OrgRead]:
    """List organizations with pagination."""

    return [OrgRead.model_validate(org) for org in list_orgs(db, skip, limit)]


@router.get("/{org_id}", response_model=OrgRead)
def get_org_endpoint(org_id: str, db: Session = Depends(get_db)) -> OrgRead:
    """Fetch an organization by UUID."""

    org = get_org(db, org_id)
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")
    return OrgRead.model_validate(org)


@router.put("/{org_id}", response_model=OrgRead)
def update_org_endpoint(
    org_id: str, payload: OrgUpdate, db: Session = Depends(get_db)
) -> OrgRead:
    """Update an organization by UUID."""

    org = get_org(db, org_id)
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")
    try:
        org = update_org(db, org, payload)
    except OrgConflictError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    return OrgRead.model_validate(org)


@router.delete("/{org_id}", status_code=status.HTTP_200_OK)
def delete_org_endpoint(org_id: str, db: Session = Depends(get_db)) -> None:
    """Delete an organization by UUID."""

    org = get_org(db, org_id)
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")
    delete_org(db, org)
    return Response(status_code=status.HTTP_200_OK)
