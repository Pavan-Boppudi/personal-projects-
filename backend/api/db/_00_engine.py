"""Database engine creation."""

from __future__ import annotations

from pathlib import Path

from sqlalchemy import create_engine, event
from sqlalchemy.engine import URL
from sqlalchemy.engine import Engine

from ..core._00_settings import Settings


def build_engine(settings: Settings) -> Engine:
    """Create a SQLAlchemy engine from settings."""

    database_url = _resolve_database_url(settings)
    _ensure_sqlite_path(database_url)
    connect_args = {}
    if _is_sqlite_url(database_url):
        connect_args = {"check_same_thread": False}
        engine = create_engine(database_url, future=True, connect_args=connect_args)
    else:
        connect_args = _postgres_connect_args(settings)
        engine = create_engine(
            database_url,
            future=True,
            connect_args=connect_args,
            pool_pre_ping=True,
            pool_size=settings.postgres_pool_size,
            max_overflow=settings.postgres_max_overflow,
            pool_timeout=settings.postgres_pool_timeout,
            pool_recycle=settings.postgres_pool_recycle,
        )
    if _is_sqlite_url(database_url) and settings.sqlite_foreign_keys:
        _enable_sqlite_foreign_keys(engine)
    return engine


def _resolve_database_url(settings: Settings) -> str | URL:
    database_url = settings.database_url
    if settings.database_type.lower() in {"postgres", "postgresql"}:
        if _has_postgres_components(settings):
            return _build_postgres_url(settings)
        if database_url.startswith("postgresql"):
            return database_url
        return _build_postgres_url(settings)
    if _is_postgres(settings, database_url) and database_url.startswith("sqlite"):
        database_url = _build_postgres_url(settings)
    return database_url


def _is_postgres(settings: Settings, database_url: str) -> bool:
    if settings.database_type.lower() in {"postgres", "postgresql"}:
        return True
    return database_url.startswith("postgresql")


def _has_postgres_components(settings: Settings) -> bool:
    user = settings.db_admin_username or settings.postgres_user
    password = settings.db_admin_password or settings.postgres_password
    return all([settings.postgres_host, settings.postgres_db, user, password])


def _build_postgres_url(settings: Settings) -> URL:
    user = settings.db_admin_username or settings.postgres_user
    password = settings.db_admin_password or settings.postgres_password
    if not all([settings.postgres_host, settings.postgres_db, user, password]):
        raise ValueError(
            "Postgres selected but required settings are missing. "
            "Set POSTGRES_HOST, POSTGRES_DB, POSTGRES_USER, POSTGRES_PASSWORD."
        )
    # Return a URL object to avoid re-parsing strings with special characters.
    return URL.create(
        drivername="postgresql+psycopg2",
        username=user,
        password=password,
        host=settings.postgres_host,
        port=settings.postgres_port,
        database=settings.postgres_db,
    )


def _postgres_connect_args(settings: Settings) -> dict:
    connect_args: dict = {}
    if settings.database_schema:
        connect_args["options"] = f"-csearch_path={settings.database_schema}"
    if settings.postgres_use_ssl:
        connect_args["sslmode"] = "require"
    return connect_args


def _ensure_sqlite_path(database_url: str | URL) -> None:
    """Create parent directories for sqlite database files."""

    if isinstance(database_url, URL):
        if not database_url.drivername.startswith("sqlite"):
            return
        db_path = database_url.database
        if not db_path or db_path == ":memory:":
            return
    else:
        if not database_url.startswith("sqlite:///") or database_url.endswith(":memory:"):
            return
        db_path = database_url.replace("sqlite:///", "", 1)
    path = Path(db_path).resolve()
    path.parent.mkdir(parents=True, exist_ok=True)


def _is_sqlite_url(database_url: str | URL) -> bool:
    if isinstance(database_url, URL):
        return database_url.drivername.startswith("sqlite")
    return database_url.startswith("sqlite")


def _enable_sqlite_foreign_keys(engine: Engine) -> None:
    """Ensure SQLite enforces foreign keys."""

    @event.listens_for(engine, "connect")
    def _set_sqlite_pragma(dbapi_connection, connection_record):
        _ = connection_record
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.execute("PRAGMA journal_mode=WAL")
        cursor.execute("PRAGMA busy_timeout=5000")
        cursor.close()
