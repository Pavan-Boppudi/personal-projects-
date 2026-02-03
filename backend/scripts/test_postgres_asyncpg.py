"""Asyncpg connectivity test for Postgres with env-based credentials."""

from __future__ import annotations

import argparse
import asyncio
import os
from pathlib import Path
from typing import Iterable
from urllib.parse import unquote

import asyncpg
import ssl
from dotenv import load_dotenv


REPO_ROOT = Path(__file__).resolve().parents[2]


def _load_env() -> None:
    env_path = REPO_ROOT / ".env"
    if env_path.exists():
        load_dotenv(dotenv_path=env_path)


def _get_env_value(key: str, fallback_key: str | None = None) -> str | None:
    return os.getenv(key) or (os.getenv(fallback_key) if fallback_key else None)


def _get_env_value_multi(*keys: str) -> str | None:
    for key in keys:
        value = os.getenv(key)
        if value:
            return value
    return None


def _candidate_passwords(password: str) -> Iterable[tuple[str, str]]:
    yield ("as_is", password)
    if "%" in password:
        decoded = unquote(password)
        if decoded != password:
            yield ("decoded", decoded)


def _format_env_value(value: str) -> str:
    if any(ch in value for ch in ["#", " ", "\t", "\""]):
        escaped = value.replace("\\", "\\\\").replace('"', '\\"')
        return f'"{escaped}"'
    return value


def _update_env_password(env_path: Path, value: str) -> None:
    lines = env_path.read_text().splitlines()
    formatted = _format_env_value(value)
    keys = {"DB_PASSWORD", "POSTGRES_PASSWORD", "DB_ADMIN_PASSWORD"}
    updated = []
    seen = set()
    for line in lines:
        if not line or line.lstrip().startswith("#") or "=" not in line:
            updated.append(line)
            continue
        key, _ = line.split("=", 1)
        if key in keys:
            updated.append(f"{key}={formatted}")
            seen.add(key)
        else:
            updated.append(line)
    for key in keys - seen:
        updated.append(f"{key}={formatted}")
    env_path.write_text("\n".join(updated) + "\n")


async def _try_connect(password: str) -> None:
    host = _get_env_value("DB_HOST", "POSTGRES_HOST")
    port = _get_env_value("DB_PORT", "POSTGRES_PORT")
    database = _get_env_value("DB_DATABASE", "POSTGRES_DB")
    user = _get_env_value_multi("DB_ADMIN_USERNAME", "DB_USERNAME", "POSTGRES_USER")
    if not all([host, port, database, user, password]):
        raise ValueError("Missing DB_HOST/DB_PORT/DB_DATABASE/DB_USERNAME/DB_PASSWORD envs.")

    use_ssl = (_get_env_value("DB_USE_SSL", "POSTGRES_USE_SSL") or "false").lower() == "true"
    ssl_arg = ssl.create_default_context() if use_ssl else None

    conn = await asyncpg.connect(
        host=host,
        port=int(port),
        database=database,
        user=user,
        password=password,
        ssl=ssl_arg,
        timeout=10.0,
        server_settings={"search_path": os.getenv("DB_SCHEMA") or os.getenv("DATABASE_SCHEMA") or "kbio"},
    )
    await conn.close()


async def main() -> int:
    parser = argparse.ArgumentParser(description="Test Postgres credentials via asyncpg.")
    parser.add_argument("--write-env", action="store_true", help="Update .env with working password.")
    args = parser.parse_args()

    _load_env()
    env_password = _get_env_value_multi("DB_ADMIN_PASSWORD", "DB_PASSWORD", "POSTGRES_PASSWORD")
    if not env_password:
        print("Missing DB_PASSWORD/POSTGRES_PASSWORD in env.")
        return 1

    for label, candidate in _candidate_passwords(env_password):
        try:
            await _try_connect(candidate)
            print(f"OK: {label}")
            if args.write_env:
                _update_env_password(REPO_ROOT / ".env", candidate)
                print("Updated .env with working password.")
            return 0
        except Exception as exc:
            print(f"FAIL: {label} ({type(exc).__name__})")

    return 2


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
