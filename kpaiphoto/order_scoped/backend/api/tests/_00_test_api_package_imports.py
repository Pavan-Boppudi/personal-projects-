"""Smoke tests for the `backend.api` package (no mocks, no pytest)."""

from __future__ import annotations

import unittest


class TestApiPackageImports(unittest.TestCase):
    def test_import_backend_api(self) -> None:
        import backend.api  # noqa: F401

