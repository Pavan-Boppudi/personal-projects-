"""Workspace endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from ...db._05_session import get_db
from ._01_schemas import WorkspaceCreate, WorkspaceRead, WorkspaceUpdate
from ._02_service import (
    WorkspaceConflictError,
    create_workspace,
    delete_workspace,
    get_workspace,
    list_workspaces,
    update_workspace,
)

router = APIRouter(prefix="/workspaces", tags=["workspaces"])


@router.post("", response_model=WorkspaceRead, status_code=status.HTTP_201_CREATED)
def create_workspace_endpoint(
    payload: WorkspaceCreate, db: Session = Depends(get_db)
) -> WorkspaceRead:
    """Create a new workspace."""

    try:
        workspace = create_workspace(db, payload)
    except WorkspaceConflictError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    return WorkspaceRead.model_validate(workspace)


@router.get("", response_model=list[WorkspaceRead])
def list_workspaces_endpoint(
    skip: int = 0, limit: int = 100, db: Session = Depends(get_db)
) -> list[WorkspaceRead]:
    """List workspaces with pagination."""

    return [WorkspaceRead.model_validate(ws) for ws in list_workspaces(db, skip, limit)]


@router.get("/{workspace_id}", response_model=WorkspaceRead)
def get_workspace_endpoint(
    workspace_id: str, db: Session = Depends(get_db)
) -> WorkspaceRead:
    """Fetch a workspace by UUID."""

    workspace = get_workspace(db, workspace_id)
    if not workspace:
        raise HTTPException(status_code=404, detail="Workspace not found")
    return WorkspaceRead.model_validate(workspace)


@router.put("/{workspace_id}", response_model=WorkspaceRead)
def update_workspace_endpoint(
    workspace_id: str, payload: WorkspaceUpdate, db: Session = Depends(get_db)
) -> WorkspaceRead:
    """Update a workspace by UUID."""

    workspace = get_workspace(db, workspace_id)
    if not workspace:
        raise HTTPException(status_code=404, detail="Workspace not found")
    try:
        workspace = update_workspace(db, workspace, payload)
    except WorkspaceConflictError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    return WorkspaceRead.model_validate(workspace)


@router.delete("/{workspace_id}", status_code=status.HTTP_200_OK)
def delete_workspace_endpoint(
    workspace_id: str, db: Session = Depends(get_db)
) -> None:
    """Delete a workspace by UUID."""

    workspace = get_workspace(db, workspace_id)
    if not workspace:
        raise HTTPException(status_code=404, detail="Workspace not found")
    delete_workspace(db, workspace)
    return Response(status_code=status.HTTP_200_OK)
