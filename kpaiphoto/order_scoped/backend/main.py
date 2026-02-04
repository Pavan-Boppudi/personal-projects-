"""ASGI entrypoint for the service.

Keep this file tiny:
- It should only expose `app` for ASGI servers (uvicorn/gunicorn).
- App wiring belongs in `backend/app/`.
"""

from __future__ import annotations

from backend.app._00_factory import create_app

app = create_app()
