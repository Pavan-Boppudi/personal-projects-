"""Identity helpers for deterministic identifiers."""

from __future__ import annotations

from uuid import UUID, uuid5

_USER_UUID_NAMESPACE = UUID("9f54f4e7-8f1d-4df1-8f42-4a9f1a3c2b8e")


def generate_user_uuid(org_id: str, workspace_id: str, user_key: str) -> str:
    """Generate a stable UUID for a user scoped to org/workspace/user key."""

    name = f"{org_id}:{workspace_id}:{user_key}"
    return str(uuid5(_USER_UUID_NAMESPACE, name))
