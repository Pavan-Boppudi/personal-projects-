import os
import sqlite3
from contextlib import contextmanager
from typing import Iterator


def get_db_path() -> str:
    return os.environ.get("KBIO_DB_PATH", "./kbio.sqlite")


def connect() -> sqlite3.Connection:
    conn = sqlite3.connect(get_db_path(), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL;")
    conn.execute("PRAGMA foreign_keys=ON;")
    return conn


def init_db(conn: sqlite3.Connection) -> None:
    conn.executescript(
        """
        CREATE TABLE IF NOT EXISTS sessions (
          session_id TEXT PRIMARY KEY,
          app_id TEXT NOT NULL,
          device_id TEXT NOT NULL,
          first_seen_at TEXT NOT NULL,
          last_seen_at TEXT NOT NULL,
          last_pulse INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS pulses (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          payload_id TEXT NOT NULL UNIQUE,
          session_id TEXT NOT NULL,
          session_pulse INTEGER NOT NULL,
          mode TEXT NOT NULL,
          action TEXT,
          created_at TEXT NOT NULL,
          received_at TEXT NOT NULL,
          payload_json TEXT NOT NULL,
          FOREIGN KEY (session_id) REFERENCES sessions(session_id) ON DELETE CASCADE
        );

        CREATE INDEX IF NOT EXISTS idx_pulses_session_pulse
          ON pulses(session_id, session_pulse);
        """
    )
    conn.commit()


@contextmanager
def db() -> Iterator[sqlite3.Connection]:
    conn = connect()
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()

