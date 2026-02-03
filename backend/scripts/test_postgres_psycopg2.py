"""psycopg2 connectivity test for Postgres with env-based credentials."""

from __future__ import annotations

import os
from pathlib import Path
from urllib.parse import unquote

import psycopg2
from dotenv import load_dotenv


REPO_ROOT = Path(__file__).resolve().parents[2]


def _load_env() -> None:
    env_path = REPO_ROOT / ".env"
    if env_path.exists():
        load_dotenv(dotenv_path=env_path)


def _get_env_value_multi(*keys: str) -> str | None:
    for key in keys:
        value = os.getenv(key)
        if value:
            return value
    return None


def _normalize(value: str | None) -> str | None:
    if value is None:
        return None
    cleaned = value.strip()
    if len(cleaned) >= 2 and cleaned[0] == cleaned[-1] and cleaned[0] in {"'", '"'}:
        cleaned = cleaned[1:-1]
    if "%" in cleaned:
        cleaned = unquote(cleaned)
    return cleaned


def main() -> int:
    _load_env()
    host = _get_env_value_multi("DB_HOST", "POSTGRES_HOST")
    port = _get_env_value_multi("DB_PORT", "POSTGRES_PORT") or "5432"
    database = _get_env_value_multi("DB_DATABASE", "POSTGRES_DB")
    user = _get_env_value_multi("DB_ADMIN_USERNAME", "DB_USERNAME", "POSTGRES_USER")
    password = _normalize(
        _get_env_value_multi("DB_ADMIN_PASSWORD", "DB_PASSWORD", "POSTGRES_PASSWORD")
    )

    if not all([host, port, database, user, password]):
        print("Missing required DB envs.")
        return 1

    sslmode = "require" if (_get_env_value_multi("DB_USE_SSL", "POSTGRES_USE_SSL") or "false").lower() == "true" else None

    try:
        conn = psycopg2.connect(
            host=host,
            port=int(port),
            dbname=database,
            user=user,
            password=password,
            sslmode=sslmode,
            connect_timeout=10,
        )
        conn.close()
        print("OK")
        return 0
    except Exception as exc:
        print(f"FAIL ({type(exc).__name__}): {exc}")
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
