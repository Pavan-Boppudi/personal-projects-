"""Database initialization helpers."""

from __future__ import annotations

from pathlib import Path
from typing import Iterable

from sqlalchemy import select, text
from sqlalchemy.schema import CreateTable
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session

from .models import Base, User, UserCredential  # noqa: F401
from ..core._45_identity import generate_user_uuid
from ..core._25_org_workspace import resolve_org_workspace_sync


def init_db(
    engine: Engine,
    sql_path: Path | None = None,
    *,
    schema: str | None = None,
) -> None:
    """Create all tables for the configured database.

    If a SQL init file is provided, it will be executed first.
    """

    if schema and engine.dialect.name == "postgresql":
        _ensure_schema(engine, schema)
    if sql_path and sql_path.exists() and engine.dialect.name == "sqlite":
        sql_text = sql_path.read_text()
        if sql_text.strip():
            _execute_sql_file(engine, sql_text)
    _create_tables_without_fks(engine)
    _ensure_user_uuid_column(engine)
    _ensure_sqlite_indexes(engine)
    _seed_demo_user(engine)


def _ensure_schema(engine: Engine, schema: str) -> None:
    """Create schema for Postgres if it does not exist."""

    with engine.begin() as conn:
        conn.execute(text(f'CREATE SCHEMA IF NOT EXISTS "{schema}"'))


def _execute_sql_file(engine: Engine, sql_text: str) -> None:
    """Execute a SQL file using engine-appropriate behavior."""

    if engine.dialect.name == "sqlite":
        with engine.begin() as conn:
            # Executescript handles multiple statements for sqlite.
            conn.connection.executescript(sql_text)
        return

    statements = _split_sql_statements(sql_text)
    if not statements:
        return
    with engine.begin() as conn:
        for statement in statements:
            conn.execute(text(statement))


def _split_sql_statements(sql_text: str) -> Iterable[str]:
    """Split SQL by semicolons for dialects that need single statements."""

    raw_statements = [chunk.strip() for chunk in sql_text.split(";")]
    return [stmt for stmt in raw_statements if stmt]


def _create_tables_without_fks(engine: Engine) -> None:
    """Create all ORM tables, excluding org/workspace foreign keys."""

    with engine.begin() as conn:
        for table in Base.metadata.sorted_tables:
            include_fks = [
                fk
                for fk in table.foreign_key_constraints
                if not any(col.name in {"org_id", "workspace_id"} for col in fk.columns)
            ]
            conn.execute(
                CreateTable(
                    table,
                    include_foreign_key_constraints=include_fks,
                    if_not_exists=True,
                )
            )


def _ensure_user_uuid_column(engine: Engine) -> None:
    """Ensure user_uuid column exists and is populated."""

    if engine.dialect.name == "sqlite":
        with engine.begin() as conn:
            columns = [
                row[1]
                for row in conn.execute(text("PRAGMA table_info(users)")).fetchall()
            ]
            if "user_uuid" not in columns:
                conn.execute(text("ALTER TABLE users ADD COLUMN user_uuid TEXT"))
            rows = conn.execute(
                text(
                    "SELECT id, org_id, workspace_id, user_id "
                    "FROM users WHERE user_uuid IS NULL OR user_uuid = ''"
                )
            ).fetchall()
            for row in rows:
                user_uuid = generate_user_uuid(row[1], row[2], row[3])
                conn.execute(
                    text("UPDATE users SET user_uuid = :user_uuid WHERE id = :id"),
                    {"user_uuid": user_uuid, "id": row[0]},
                )
            conn.execute(
                text("CREATE UNIQUE INDEX IF NOT EXISTS uq_users_user_uuid ON users (user_uuid)")
            )
        return

    if engine.dialect.name == "postgresql":
        with engine.begin() as conn:
            conn.execute(
                text("ALTER TABLE users ADD COLUMN IF NOT EXISTS user_uuid UUID")
            )
            conn.execute(
                text("CREATE UNIQUE INDEX IF NOT EXISTS uq_users_user_uuid ON users (user_uuid)")
            )

        session = Session(bind=engine)
        try:
            rows = (
                session.execute(select(User).where(User.user_uuid.is_(None)))
                .scalars()
                .all()
            )
            if rows:
                for user in rows:
                    user.user_uuid = generate_user_uuid(
                        user.org_id, user.workspace_id, user.user_id
                    )
                session.commit()
        finally:
            session.close()


def _ensure_sqlite_indexes(engine: Engine) -> None:
    """Create performance indexes for sqlite."""

    if engine.dialect.name != "sqlite":
        return
    with engine.begin() as conn:
        conn.execute(
            text(
                "CREATE INDEX IF NOT EXISTS idx_sessions_org_workspace_user "
                "ON sessions (org_id, workspace_id, user_id)"
            )
        )
        conn.execute(
            text("CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions (user_id)")
        )
        conn.execute(
            text(
                "CREATE INDEX IF NOT EXISTS idx_telemetry_batches_session "
                "ON telemetry_batches (session_id, session_pulse, org_id, workspace_id)"
            )
        )
        conn.execute(
            text(
                "CREATE INDEX IF NOT EXISTS idx_sdk_outputs_session "
                "ON sdk_outputs (session_id, session_pulse, org_id, workspace_id, user_id)"
            )
        )
        conn.execute(
            text(
                "CREATE INDEX IF NOT EXISTS idx_historical_trust_scores_user "
                "ON historical_trust_scores (org_id, workspace_id, user_id, created_at)"
            )
        )


def _seed_demo_user(engine: Engine) -> None:
    """Seed a demo org/workspace + user for local auth flows (idempotent)."""

    default_org = "11111111-1111-1111-1111-111111111111"
    default_workspace = "22222222-2222-2222-2222-222222222222"
    default_username = "srigadde01"
    default_password = "chaitu@GSK07"
    default_email = "srigadde01@example.com"
    default_phone = "0000000000"
    default_mpin = "0000"

    session = Session(bind=engine)
    try:
        org_id, workspace_id = resolve_org_workspace_sync(
            session,
            org_value=default_org,
            workspace_value=default_workspace,
        )
        existing = (
            session.execute(
                select(UserCredential).where(
                    UserCredential.workspace_id == workspace_id,
                    UserCredential.username == default_username,
                )
            )
            .scalar_one_or_none()
        )
        if existing:
            return
        user = User(
            user_id=default_username,
            user_uuid=generate_user_uuid(org_id, workspace_id, default_username),
            email=default_email,
            phone_number=default_phone,
            display_name=default_username,
            org_id=org_id,
            workspace_id=workspace_id,
        )
        session.add(user)
        session.commit()
        session.refresh(user)
        credential = UserCredential(
            username=default_username,
            password=default_password,
            mpin=default_mpin,
            security_questions_json=[],
            org_id=org_id,
            workspace_id=workspace_id,
            user_id=user.id,
        )
        session.add(credential)
        session.commit()
    finally:
        session.close()
