"""Initialize Qdrant collection and indexes."""

from __future__ import annotations

from backend.api.core._00_settings import Settings
from backend.api.core._40_qdrant import ensure_collection, get_qdrant_client


def main() -> None:
    settings = Settings()
    client = get_qdrant_client(settings)
    if client is None:
        print("qdrant not configured (set QDRANT_URL and QDRANT_API_KEY)")
        return
    ensure_collection(client, settings.qdrant_collection, vector_dim=256)
    print(f"qdrant collection ready: {settings.qdrant_collection}")


if __name__ == "__main__":
    main()
