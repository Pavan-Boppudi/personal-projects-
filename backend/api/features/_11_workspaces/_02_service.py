"""Workspace data access layer."""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ...db.models import Workspace
from ._01_schemas import WorkspaceCreate, WorkspaceUpdate


class WorkspaceServiceError(Exception):
    """Base error for workspace operations."""


class WorkspaceConflictError(WorkspaceServiceError):
    """Raised when unique constraints are violated."""


def create_workspace(db: Session, payload: WorkspaceCreate) -> Workspace:
    """Create and persist a workspace."""

    workspace = Workspace(
        workspace_uuid=payload.workspace_uuid,
        workspace_name=payload.workspace_name,
        org_id=payload.org_id,
    )
    db.add(workspace)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise WorkspaceConflictError("Workspace already exists") from exc
    db.refresh(workspace)
    return workspace


def list_workspaces(db: Session, skip: int, limit: int) -> list[Workspace]:
    """Return a page of workspaces."""

    return list(db.execute(select(Workspace).offset(skip).limit(limit)).scalars())


def get_workspace(db: Session, workspace_id: str) -> Workspace | None:
    """Fetch a workspace by UUID."""

    return db.execute(
        select(Workspace).where(Workspace.workspace_uuid == workspace_id)
    ).scalar_one_or_none()


def update_workspace(
    db: Session, workspace: Workspace, payload: WorkspaceUpdate
) -> Workspace:
    """Update a workspace."""

    if payload.workspace_name is not None:
        workspace.workspace_name = payload.workspace_name
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise WorkspaceConflictError("Workspace update conflicts with existing data") from exc
    db.refresh(workspace)
    return workspace


def delete_workspace(db: Session, workspace: Workspace) -> None:
    """Delete a workspace."""

    db.delete(workspace)
    db.commit()
