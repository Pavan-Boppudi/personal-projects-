"""Sync data from Postgres (schema kbio) to SQLite for local testing."""

from __future__ import annotations

import os
import sys
from pathlib import Path

from dotenv import load_dotenv
from sqlalchemy import create_engine
from sqlalchemy.engine import URL

REPO_ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO_ROOT))

from backend.api.db.models import Base  # noqa: E402


def _load_env_defaults() -> None:
    env_path = Path(__file__).resolve().parents[2] / ".env"
    if env_path.exists():
        load_dotenv(dotenv_path=env_path)


def _build_postgres_url() -> str:
    url = os.getenv("POSTGRES_SYNC_URL")
    if url:
        return url
    host = os.getenv("POSTGRES_HOST") or os.getenv("DB_HOST")
    port = os.getenv("POSTGRES_PORT") or os.getenv("DB_PORT") or "5432"
    db = os.getenv("POSTGRES_DB") or os.getenv("DB_DATABASE")
    user = (
        os.getenv("DB_ADMIN_USERNAME")
        or os.getenv("POSTGRES_USER")
        or os.getenv("DB_USERNAME")
    )
    password = (
        os.getenv("DB_ADMIN_PASSWORD")
        or os.getenv("POSTGRES_PASSWORD")
        or os.getenv("DB_PASSWORD")
    )
    if not all([host, db, user, password]):
        raise ValueError(
            "Missing Postgres creds. Set POSTGRES_SYNC_URL or "
            "POSTGRES_HOST/POSTGRES_DB/POSTGRES_USER/POSTGRES_PASSWORD."
        )
    return str(
        URL.create(
            drivername="postgresql+psycopg2",
            username=user,
            password=password,
            host=host,
            port=int(port),
            database=db,
        )
    )


def _build_sqlite_url() -> str:
    url = os.getenv("SQLITE_SYNC_URL")
    if url:
        return url
    url = os.getenv("DATABASE_URL")
    if url and url.startswith("sqlite"):
        return url
    repo_root = Path(__file__).resolve().parents[2]
    return f"sqlite:///{(repo_root / 'backend/data/app.db').as_posix()}"


def _ensure_sqlite_path(database_url: str) -> None:
    if not database_url.startswith("sqlite:///"):
        return
    db_path = database_url.replace("sqlite:///", "", 1)
    Path(db_path).resolve().parent.mkdir(parents=True, exist_ok=True)


def sync_postgres_to_sqlite(truncate: bool = True) -> None:
    _load_env_defaults()
    schema = os.getenv("DATABASE_SCHEMA", "kbio")
    postgres_url = _build_postgres_url()
    sqlite_url = _build_sqlite_url()

    pg_engine = create_engine(
        postgres_url,
        future=True,
        connect_args={"options": f"-csearch_path={schema}"},
        pool_pre_ping=True,
    )
    _ensure_sqlite_path(sqlite_url)
    sqlite_engine = create_engine(
        sqlite_url, future=True, connect_args={"check_same_thread": False}
    )

    Base.metadata.create_all(bind=sqlite_engine)
    tables = list(Base.metadata.sorted_tables)

    with sqlite_engine.begin() as sqlite_conn, pg_engine.begin() as pg_conn:
        if truncate:
            for table in reversed(tables):
                sqlite_conn.execute(table.delete())

        for table in tables:
            rows = list(pg_conn.execute(table.select()).mappings())
            if rows:
                sqlite_conn.execute(table.insert(), rows)


if __name__ == "__main__":
    sync_postgres_to_sqlite(truncate=True)
