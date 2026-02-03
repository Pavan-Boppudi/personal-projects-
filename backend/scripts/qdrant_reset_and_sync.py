"""Reset Qdrant collection and rehydrate vectors from Postgres."""

from __future__ import annotations

import argparse
import os
import sys
from pathlib import Path

from dotenv import load_dotenv
from sqlalchemy import create_engine, select
from sqlalchemy.engine import URL
from sqlalchemy.orm import sessionmaker

REPO_ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO_ROOT))

from backend.api.core._00_settings import Settings  # noqa: E402
from backend.api.core._30_mouse_vectorization import unpack_vector  # noqa: E402
from backend.api.core._40_qdrant import ensure_collection, get_qdrant_client, upsert_vector  # noqa: E402
from backend.api.db.models import KeyboardVector, MouseVector  # noqa: E402


def _load_env_defaults() -> None:
    env_path = REPO_ROOT / ".env"
    if env_path.exists():
        load_dotenv(dotenv_path=env_path)


def _build_postgres_url(settings: Settings) -> str:
    if settings.database_url.startswith("postgresql"):
        return settings.database_url
    host = settings.postgres_host
    port = settings.postgres_port
    db = settings.postgres_db
    user = settings.db_admin_username or settings.postgres_user
    password = settings.db_admin_password or settings.postgres_password
    if not all([host, db, user, password]):
        raise ValueError(
            "Missing Postgres creds. Set POSTGRES_HOST/POSTGRES_DB/POSTGRES_USER/POSTGRES_PASSWORD."
        )
    return str(
        URL.create(
            drivername="postgresql+psycopg2",
            username=user,
            password=password,
            host=host,
            port=port,
            database=db,
        )
    )


def reset_qdrant_collection(settings: Settings) -> None:
    client = get_qdrant_client(settings)
    if client is None:
        raise RuntimeError("Qdrant client is not configured")
    collection = settings.qdrant_collection
    try:
        client.delete_collection(collection_name=collection)
    except Exception:
        pass
    ensure_collection(client, collection, vector_dim=256)


def rehydrate_qdrant(settings: Settings) -> None:
    client = get_qdrant_client(settings)
    if client is None:
        raise RuntimeError("Qdrant client is not configured")
    ensure_collection(client, settings.qdrant_collection, vector_dim=256)

    engine = create_engine(
        _build_postgres_url(settings),
        future=True,
        connect_args={"options": f"-csearch_path={settings.database_schema}"},
        pool_pre_ping=True,
    )
    SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)

    with SessionLocal() as db:
        keyboard_rows = db.execute(select(KeyboardVector)).scalars().all()
        for record in keyboard_rows:
            vector = record.vector_json or []
            if not vector:
                continue
            point_id = upsert_vector(
                client=client,
                collection=settings.qdrant_collection,
                vector=vector,
                payload={
                    "vector_type": "keyboard",
                    "org_id": record.org_id,
                    "workspace_id": record.workspace_id,
                    "user_id": record.user_id,
                    "session_id": record.session_id,
                    "session_pulse": record.session_pulse,
                    "vector_dim": record.vector_dim,
                    "model_version": record.model_version,
                    "feature_version": record.feature_version,
                    "created_at": int(record.created_at.timestamp()) if record.created_at else None,
                },
                point_id=record.qdrant_id,
            )
            if record.qdrant_id != point_id:
                record.qdrant_id = point_id

        mouse_rows = db.execute(select(MouseVector)).scalars().all()
        for record in mouse_rows:
            vector = unpack_vector(record.vector)
            if not vector:
                continue
            point_id = upsert_vector(
                client=client,
                collection=settings.qdrant_collection,
                vector=vector,
                payload={
                    "vector_type": "mouse",
                    "org_id": record.org_id,
                    "workspace_id": record.workspace_id,
                    "user_id": record.user_id,
                    "session_id": record.session_id,
                    "vector_dim": record.vector_dim,
                    "model_version": record.model_version,
                    "feature_version": record.feature_version,
                    "profile_scope": record.profile_scope,
                    "day_type": record.day_type,
                    "time_bucket": record.time_bucket,
                    "created_at": int(record.created_at.timestamp()) if record.created_at else None,
                },
                point_id=record.qdrant_id,
            )
            if record.qdrant_id != point_id:
                record.qdrant_id = point_id

        db.commit()


def main() -> None:
    _load_env_defaults()
    settings = Settings()

    parser = argparse.ArgumentParser(description="Reset Qdrant and rehydrate from Postgres.")
    parser.add_argument("--reset-only", action="store_true", help="Only reset Qdrant.")
    parser.add_argument("--rehydrate-only", action="store_true", help="Only rehydrate Qdrant.")
    parser.add_argument(
        "--sync-sqlite",
        action="store_true",
        help="Also sync Postgres data to SQLite after rehydration.",
    )
    args = parser.parse_args()

    if not args.rehydrate_only:
        reset_qdrant_collection(settings)
    if not args.reset_only:
        rehydrate_qdrant(settings)
        if args.sync_sqlite:
            from backend.scripts.sync_postgres_to_sqlite import sync_postgres_to_sqlite

            sync_postgres_to_sqlite(truncate=True)


if __name__ == "__main__":
    main()
