"""Smoke test: ensure app factory builds a FastAPI app."""

from __future__ import annotations

import unittest

from backend.app._00_factory import create_app


class TestCreateApp(unittest.TestCase):
    def test_create_app(self) -> None:
        app = create_app()
        self.assertIsNotNone(app)

