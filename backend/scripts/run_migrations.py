"""Simple SQL migration runner."""

from __future__ import annotations

from pathlib import Path

from sqlalchemy import text

from backend.api.core._00_settings import Settings
from backend.api.db._00_engine import build_engine


def main() -> None:
    settings = Settings()
    engine = build_engine(settings)
    sql_dir = Path(__file__).resolve().parents[1] / "sql"
    migration_files = sorted(
        path for path in sql_dir.iterdir() if path.suffix == ".sql" and path.name != "00_init.sql"
    )

    with engine.begin() as conn:
        conn.execute(
            text(
                """
                CREATE TABLE IF NOT EXISTS schema_migrations (
                  filename TEXT PRIMARY KEY,
                  applied_at TIMESTAMP NOT NULL
                )
                """
            )
        )
        applied = {
            row[0]
            for row in conn.execute(text("SELECT filename FROM schema_migrations")).fetchall()
        }

        for path in migration_files:
            if path.name in applied:
                continue
            sql = path.read_text()
            raw = conn.connection
            if hasattr(raw, "executescript"):
                raw.executescript(sql)  # type: ignore[attr-defined]
            else:
                conn.exec_driver_sql(sql)
            conn.execute(
                text(
                    "INSERT INTO schema_migrations (filename, applied_at) VALUES (:name, CURRENT_TIMESTAMP)"
                ),
                {"name": path.name},
            )
            print(f"applied {path.name}")


if __name__ == "__main__":
    main()
