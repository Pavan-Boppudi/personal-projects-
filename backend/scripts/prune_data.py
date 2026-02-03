"""Prune old records for retention."""

from __future__ import annotations

import os
from datetime import datetime, timedelta, timezone

from sqlalchemy import delete

from backend.api.core._00_settings import Settings
from backend.api.core._40_qdrant import get_qdrant_client
from backend.api.db._00_engine import build_engine
from backend.api.db._05_session import build_sessionmaker
from backend.api.db.models import AiScoreSummary, KeyboardVector, MouseVector, SdkOutput

try:
    from qdrant_client.http import models as qmodels
except ImportError:  # pragma: no cover
    qmodels = None  # type: ignore[misc,assignment]


TABLE_MAP = {
    "ai_score_summaries": AiScoreSummary,
    "sdk_outputs": SdkOutput,
    "keyboard_vectors": KeyboardVector,
    "mouse_vectors": MouseVector,
}


def _parse_tables(raw: str) -> list[str]:
    tables = [item.strip() for item in raw.split(",") if item.strip()]
    return [table for table in tables if table in TABLE_MAP]


def main() -> None:
    if os.getenv("PRUNE_ENABLED", "false").lower() != "true":
        print("prune disabled (set PRUNE_ENABLED=true to run)")
        return
    retention_days = int(os.getenv("RETENTION_DAYS", "30"))
    table_list = os.getenv(
        "PRUNE_TABLES", "ai_score_summaries,sdk_outputs,keyboard_vectors,mouse_vectors"
    )
    prune_tables = _parse_tables(table_list)
    prune_qdrant = os.getenv("PRUNE_QDRANT", "false").lower() == "true"

    cutoff = datetime.now(timezone.utc) - timedelta(days=retention_days)

    settings = Settings()
    engine = build_engine(settings)
    sessionmaker = build_sessionmaker(engine)

    with sessionmaker() as db:
        for table in prune_tables:
            model = TABLE_MAP[table]
            result = db.execute(delete(model).where(model.created_at < cutoff))
            db.commit()
            print(f"pruned {table}: {result.rowcount or 0}")

    if prune_qdrant:
        _prune_qdrant(settings, cutoff)


def _prune_qdrant(settings: Settings, cutoff: datetime) -> None:
    client = get_qdrant_client(settings)
    if client is None or qmodels is None:
        return
    try:
        client.delete(
            collection_name=settings.qdrant_collection,
            points_selector=qmodels.Filter(
                must=[
                    qmodels.FieldCondition(
                        key="created_at",
                        range=qmodels.Range(lt=int(cutoff.timestamp())),
                    )
                ]
            ),
        )
        print("pruned qdrant points")
    except Exception as exc:
        print(f"qdrant prune failed: {exc}")


if __name__ == "__main__":
    main()
