"""SQLite connectivity test using DATABASE_URL."""

from __future__ import annotations

import os
import sqlite3
from pathlib import Path

from dotenv import load_dotenv


REPO_ROOT = Path(__file__).resolve().parents[2]


def main() -> int:
    env_path = REPO_ROOT / ".env"
    if env_path.exists():
        load_dotenv(dotenv_path=env_path)

    db_url = os.getenv("DATABASE_URL") or ""
    if not db_url.startswith("sqlite:///"):
        print("DATABASE_URL is not sqlite:///...")
        return 1

    db_path = db_url.replace("sqlite:///", "", 1)
    Path(db_path).resolve().parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(db_path)
    conn.execute("SELECT 1")
    conn.close()
    print("OK: sqlite connected")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
