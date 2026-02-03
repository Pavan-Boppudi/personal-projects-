"""Helpers for resolving org/workspace UUIDs from codes or UUIDs."""

from __future__ import annotations

from datetime import datetime, timezone
from uuid import UUID, uuid4

import asyncpg
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..db.models import Org, Workspace


def _is_uuid(value: str) -> bool:
    try:
        UUID(str(value))
    except ValueError:
        return False
    return True


def _new_uuid() -> str:
    return str(uuid4())


def _normalize_uuid(value: object) -> str:
    if isinstance(value, UUID):
        return str(value)
    return str(value)


def resolve_org_workspace_sync(
    db: Session,
    *,
    org_value: str,
    workspace_value: str,
) -> tuple[str, str]:
    """Return (org_uuid, workspace_uuid) for org/workspace values."""

    if not org_value or not workspace_value:
        raise ValueError("org_id/workspace_id required")

    org = None
    if _is_uuid(org_value):
        org = (
            db.execute(select(Org).where(Org.org_uuid == org_value))
            .scalar_one_or_none()
        )
        if not org:
            org = (
                db.execute(select(Org).where(Org.org_code == org_value))
                .scalar_one_or_none()
            )
    else:
        org = (
            db.execute(select(Org).where(Org.org_code == org_value))
            .scalar_one_or_none()
        )
    if not org:
        org = Org(
            org_uuid=org_value if _is_uuid(org_value) else _new_uuid(),
            org_code=org_value,
            org_name=org_value,
        )
        db.add(org)
        db.commit()
        db.refresh(org)

    org_uuid = org.org_uuid

    workspace = None
    workspace_is_uuid = _is_uuid(workspace_value)
    if workspace_is_uuid:
        workspace = (
            db.execute(
                select(Workspace).where(
                    Workspace.org_id == org_uuid,
                    Workspace.workspace_uuid == workspace_value,
                )
            )
            .scalar_one_or_none()
        )
    if not workspace:
        workspace = (
            db.execute(
                select(Workspace).where(
                    Workspace.org_id == org_uuid,
                    Workspace.workspace_name == workspace_value,
                )
            )
            .scalar_one_or_none()
        )
    if not workspace:
        workspace_uuid = workspace_value if workspace_is_uuid else _new_uuid()
        workspace = Workspace(
            workspace_uuid=workspace_uuid,
            workspace_name=workspace_value,
            org_id=org_uuid,
        )
        db.add(workspace)
        db.commit()
        db.refresh(workspace)

    return org_uuid, workspace.workspace_uuid


async def resolve_org_workspace_async(
    conn: asyncpg.Connection,
    *,
    org_value: str,
    workspace_value: str,
) -> tuple[str, str]:
    """Return (org_uuid, workspace_uuid) for org/workspace values using asyncpg."""

    if not org_value or not workspace_value:
        raise ValueError("org_id/workspace_id required")

    now = datetime.now(timezone.utc)
    org_uuid = None
    if _is_uuid(org_value):
        org_uuid = await conn.fetchval(
            "SELECT org_uuid FROM orgs WHERE org_uuid = $1",
            org_value,
        )
        if not org_uuid:
            org_uuid = await conn.fetchval(
                "SELECT org_uuid FROM orgs WHERE org_code = $1",
                org_value,
            )
    else:
        org_uuid = await conn.fetchval(
            "SELECT org_uuid FROM orgs WHERE org_code = $1",
            org_value,
        )
    if not org_uuid:
        new_org_uuid = org_value if _is_uuid(org_value) else _new_uuid()
        org_uuid = await conn.fetchval(
            """
            INSERT INTO orgs (org_uuid, org_code, org_name, created_at, updated_at)
            VALUES ($1, $2, $3, $4, $5)
            RETURNING org_uuid
            """,
            new_org_uuid,
            org_value,
            org_value,
            now,
            now,
        )

    org_uuid = _normalize_uuid(org_uuid)

    workspace_uuid = None
    workspace_is_uuid = _is_uuid(workspace_value)
    if workspace_is_uuid:
        workspace_uuid = await conn.fetchval(
            """
            SELECT workspace_uuid
            FROM workspaces
            WHERE org_id = $1 AND workspace_uuid = $2
            """,
            org_uuid,
            workspace_value,
        )
    if not workspace_uuid:
        workspace_uuid = await conn.fetchval(
            """
            SELECT workspace_uuid
            FROM workspaces
            WHERE org_id = $1 AND workspace_name = $2
            """,
            org_uuid,
            workspace_value,
        )
    if not workspace_uuid:
        new_workspace_uuid = workspace_value if workspace_is_uuid else _new_uuid()
        workspace_uuid = await conn.fetchval(
            """
            INSERT INTO workspaces (
                workspace_uuid,
                workspace_name,
                org_id,
                created_at,
                updated_at
            )
            VALUES ($1, $2, $3, $4, $5)
            RETURNING workspace_uuid
            """,
            new_workspace_uuid,
            workspace_value,
            org_uuid,
            now,
            now,
        )

    return _normalize_uuid(org_uuid), _normalize_uuid(workspace_uuid)
