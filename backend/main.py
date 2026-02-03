"""Entrypoint for running the API service."""

from __future__ import annotations

import uvicorn

from .app._00_factory import create_app

app = create_app()


if __name__ == "__main__":
    uvicorn.run("backend.main:app", host="0.0.0.0", port=8000, reload=False)
