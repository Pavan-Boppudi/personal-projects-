"""Sanity check Qdrant connectivity and configuration."""

from __future__ import annotations

import socket
from urllib.parse import urlparse

from backend.api.core._00_settings import Settings
from backend.api.core._40_qdrant import get_qdrant_client


def main() -> None:
    settings = Settings()
    url = settings.qdrant_url or ""
    print(f"QDRANT_URL={url}")
    print(f"QDRANT_COLLECTION={settings.qdrant_collection}")
    print(f"QDRANT_ENABLED={settings.qdrant_enabled}")
    print(f"QDRANT_API_KEY set={bool(settings.qdrant_api_key)}")

    if not url:
        print("status=error missing QDRANT_URL")
        return

    parsed = urlparse(url)
    if not parsed.scheme or not parsed.hostname:
        print("status=error invalid QDRANT_URL (missing scheme/host)")
        return

    host = parsed.hostname
    port = parsed.port or (6333 if parsed.scheme == "https" else 6334)
    print(f"host={host}")
    print(f"port={port}")

    try:
        ip = socket.gethostbyname(host)
        print(f"dns=ok ip={ip}")
    except Exception as exc:
        print(f"dns=error {exc}")
        return

    client = get_qdrant_client(settings)
    if client is None:
        print("status=error qdrant client not configured")
        return
    try:
        collections = client.get_collections()
        names = [c.name for c in collections.collections]
        print(f"qdrant=ok collections={names}")
    except Exception as exc:
        print(f"qdrant=error {exc}")


if __name__ == "__main__":
    main()
