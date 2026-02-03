"""Auth service helpers."""

from __future__ import annotations

import json
import secrets
from datetime import datetime
from uuid import UUID, uuid4

import asyncpg
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ...core._25_org_workspace import resolve_org_workspace_async, resolve_org_workspace_sync
from ...core._45_identity import generate_user_uuid
from ...core._45_identity import generate_user_uuid
from ...db.models import Org, Session as UserSession, User, UserCredential, Workspace


def _normalize_value(value: str) -> str:
    return value.strip()


def _is_uuid(value: str) -> bool:
    try:
        UUID(value)
    except ValueError:
        return False
    return True


def _new_uuid() -> str:
    return str(uuid4())


class AuthServiceError(Exception):
    """Base error for auth operations."""


class AuthConflictError(AuthServiceError):
    """Raised when signup conflicts occur."""


class AuthInvalidError(AuthServiceError):
    """Raised when credentials are invalid."""


def _resolve_org_workspace(
    db: Session, org_code: str, workspace_code: str
) -> tuple[Org, Workspace]:
    org_uuid, workspace_uuid = resolve_org_workspace_sync(
        db,
        org_value=org_code,
        workspace_value=workspace_code,
    )
    org = (
        db.execute(select(Org).where(Org.org_uuid == org_uuid))
        .scalar_one()
    )
    workspace = (
        db.execute(select(Workspace).where(Workspace.workspace_uuid == workspace_uuid))
        .scalar_one()
    )
    return org, workspace


def signup_user(
    db: Session,
    *,
    username: str,
    email: str,
    phone_number: str,
    mpin: str,
    password: str,
    security_questions: list[dict],
    display_name: str | None,
    org_code: str,
    workspace_code: str,
) -> tuple[User, UserCredential]:
    username = _normalize_value(username)
    email = _normalize_value(email)
    phone_number = _normalize_value(phone_number)
    mpin = _normalize_value(mpin)
    password = _normalize_value(password)
    org_code = _normalize_value(org_code)
    workspace_code = _normalize_value(workspace_code)
    org, workspace = _resolve_org_workspace(db, org_code, workspace_code)

    existing_username = (
        db.execute(
            select(UserCredential).where(
                UserCredential.workspace_id == workspace.workspace_uuid,
                UserCredential.username == username,
            )
        ).scalar_one_or_none()
    )
    existing_email = (
        db.execute(
            select(User).where(
                User.workspace_id == workspace.workspace_uuid,
                User.email == email,
            )
        ).scalar_one_or_none()
    )
    existing_phone = (
        db.execute(
            select(User).where(
                User.workspace_id == workspace.workspace_uuid,
                User.phone_number == phone_number,
            )
        ).scalar_one_or_none()
    )
    if existing_username or existing_email or existing_phone:
        raise AuthConflictError("User already exists")

    user = User(
        user_id=username,
        user_uuid=generate_user_uuid(
            org.org_uuid,
            workspace.workspace_uuid,
            username,
        ),
        display_name=display_name,
        email=email,
        phone_number=phone_number,
        org_id=org.org_uuid,
        workspace_id=workspace.workspace_uuid,
    )
    db.add(user)
    db.flush()

    credential = UserCredential(
        username=username,
        password=password,
        mpin=mpin,
        security_questions_json=security_questions,
        org_id=org.org_uuid,
        workspace_id=workspace.workspace_uuid,
        user_id=user.id,
    )
    db.add(credential)

    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise AuthConflictError("User already exists") from exc

    db.refresh(user)
    db.refresh(credential)
    return user, credential


def login_user(
    db: Session,
    *,
    username: str | None,
    password: str | None,
    phone_number: str | None,
    mpin: str | None,
    org_code: str,
    workspace_code: str,
    anomalous_label: bool | None = None,
) -> tuple[User, UserCredential, UserSession]:
    username = _normalize_value(username) if username else None
    password = _normalize_value(password) if password else None
    phone_number = _normalize_value(phone_number) if phone_number else None
    mpin = _normalize_value(mpin) if mpin else None
    org_code = _normalize_value(org_code)
    workspace_code = _normalize_value(workspace_code)
    org, workspace = _resolve_org_workspace(db, org_code, workspace_code)

    credential = None
    user = None
    if username and password:
        credential = (
            db.execute(
                select(UserCredential).where(
                    UserCredential.workspace_id == workspace.workspace_uuid,
                    UserCredential.username == username,
                )
            ).scalar_one_or_none()
        )
        if not credential or not secrets.compare_digest(password, credential.password):
            raise AuthInvalidError("Invalid credentials")
    elif phone_number and mpin:
        user = (
            db.execute(
                select(User).where(
                    User.workspace_id == workspace.workspace_uuid,
                    User.phone_number == phone_number,
                )
            ).scalar_one_or_none()
        )
        if not user:
            raise AuthInvalidError("Invalid credentials")
        credential = (
            db.execute(
                select(UserCredential).where(UserCredential.user_id == user.id)
            ).scalar_one_or_none()
        )
        if not credential or not secrets.compare_digest(mpin, credential.mpin):
            raise AuthInvalidError("Invalid credentials")
    else:
        raise AuthInvalidError("Invalid credentials")

    credential.updated_at = datetime.utcnow()

    session = UserSession(
        session_id=secrets.token_hex(16),
        started_at=datetime.utcnow(),
        last_seen_at=datetime.utcnow(),
        session_metadata={"source": "demo_login"},
        anomalous_label=anomalous_label,
        org_id=org.org_uuid,
        workspace_id=workspace.workspace_uuid,
        user_id=credential.user_id,
    )
    db.add(session)

    db.commit()
    db.refresh(session)

    user = user or db.get(User, credential.user_id)
    if not user:
        raise AuthInvalidError("User not found")

    return user, credential, session


async def signup_user_async(
    pool: asyncpg.pool.Pool,
    *,
    username: str,
    email: str,
    phone_number: str,
    mpin: str,
    password: str,
    security_questions: list[dict],
    display_name: str | None,
    org_code: str,
    workspace_code: str,
) -> tuple[dict, dict]:
    username = _normalize_value(username)
    email = _normalize_value(email)
    phone_number = _normalize_value(phone_number)
    mpin = _normalize_value(mpin)
    password = _normalize_value(password)
    org_code = _normalize_value(org_code)
    workspace_code = _normalize_value(workspace_code)
    now = datetime.utcnow()

    async with pool.acquire() as conn:
        async with conn.transaction():
            org_uuid, workspace_uuid = await resolve_org_workspace_async(
                conn,
                org_value=org_code,
                workspace_value=workspace_code,
            )

            exists_username = await conn.fetchval(
                """
                SELECT 1 FROM user_credentials
                WHERE workspace_id = $1 AND username = $2
                """,
                workspace_uuid,
                username,
            )
            exists_email = await conn.fetchval(
                "SELECT 1 FROM users WHERE workspace_id = $1 AND email = $2",
                workspace_uuid,
                email,
            )
            exists_phone = await conn.fetchval(
                "SELECT 1 FROM users WHERE workspace_id = $1 AND phone_number = $2",
                workspace_uuid,
                phone_number,
            )
            if exists_username or exists_email or exists_phone:
                raise AuthConflictError("User already exists")

            user_uuid = generate_user_uuid(org_uuid, workspace_uuid, username)
            user_row = await conn.fetchrow(
                """
                INSERT INTO users (
                    user_id,
                    user_uuid,
                    display_name,
                    email,
                    phone_number,
                    org_id,
                    workspace_id,
                    created_at,
                    updated_at
                )
                VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
                RETURNING id, user_uuid, org_id, workspace_id, created_at, updated_at
                """,
                username,
                user_uuid,
                display_name,
                email,
                phone_number,
                org_uuid,
                workspace_uuid,
                now,
                now,
            )

            security_questions_json = json.dumps(security_questions)
            credential_row = await conn.fetchrow(
                """
                INSERT INTO user_credentials (
                    username,
                    password,
                    mpin,
                    security_questions_json,
                    org_id,
                    workspace_id,
                    user_id,
                    created_at,
                    updated_at
                )
                VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
                RETURNING username
                """,
                username,
                password,
                mpin,
                security_questions_json,
                org_uuid,
                workspace_uuid,
                user_row["id"],
                now,
                now,
            )

    return dict(user_row), dict(credential_row)


async def login_user_async(
    pool: asyncpg.pool.Pool,
    *,
    username: str | None,
    password: str | None,
    phone_number: str | None,
    mpin: str | None,
    org_code: str,
    workspace_code: str,
    anomalous_label: bool | None = None,
) -> tuple[dict, dict, dict]:
    username = _normalize_value(username) if username else None
    password = _normalize_value(password) if password else None
    phone_number = _normalize_value(phone_number) if phone_number else None
    mpin = _normalize_value(mpin) if mpin else None
    org_code = _normalize_value(org_code)
    workspace_code = _normalize_value(workspace_code)
    now = datetime.utcnow()

    async with pool.acquire() as conn:
        async with conn.transaction():
            org_uuid, workspace_uuid = await resolve_org_workspace_async(
                conn,
                org_value=org_code,
                workspace_value=workspace_code,
            )

            credential_row = None
            user_id = None
            if username and password:
                credential_row = await conn.fetchrow(
                    """
                    SELECT id, user_id, username, password
                    FROM user_credentials
                    WHERE workspace_id = $1 AND username = $2
                    """,
                    workspace_uuid,
                    username,
                )
                if not credential_row or not secrets.compare_digest(
                    password, credential_row["password"]
                ):
                    raise AuthInvalidError("Invalid credentials")
                user_id = credential_row["user_id"]
            elif phone_number and mpin:
                user_row = await conn.fetchrow(
                    """
                    SELECT id
                    FROM users
                    WHERE workspace_id = $1 AND phone_number = $2
                    """,
                    workspace_uuid,
                    phone_number,
                )
                if not user_row:
                    raise AuthInvalidError("Invalid credentials")
                user_id = user_row["id"]
                credential_row = await conn.fetchrow(
                    """
                    SELECT id, user_id, username, mpin
                    FROM user_credentials
                    WHERE user_id = $1
                    """,
                    user_id,
                )
                if not credential_row or not secrets.compare_digest(
                    mpin, credential_row["mpin"]
                ):
                    raise AuthInvalidError("Invalid credentials")
            else:
                raise AuthInvalidError("Invalid credentials")

            await conn.execute(
                "UPDATE user_credentials SET updated_at = $1 WHERE id = $2",
                now,
                credential_row["id"],
            )

            session_id = secrets.token_hex(16)
            await conn.execute(
                """
                INSERT INTO sessions (
                    session_id,
                    started_at,
                    last_seen_at,
                    session_metadata,
                    anomalous_label,
                    org_id,
                    workspace_id,
                    user_id,
                    created_at,
                    updated_at
                )
                VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
                """,
                session_id,
                now,
                now,
                json.dumps({"source": "demo_login"}),
                anomalous_label,
                org_uuid,
                workspace_uuid,
                user_id,
                now,
                now,
            )

            user_row = await conn.fetchrow(
                """
                SELECT id, user_id, user_uuid, org_id, workspace_id, created_at, updated_at
                FROM users
                WHERE id = $1
                """,
                user_id,
            )

    return dict(user_row), dict(credential_row), {"session_id": session_id}
