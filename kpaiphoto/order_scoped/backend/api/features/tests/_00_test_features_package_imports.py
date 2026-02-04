"""Smoke tests for the features namespace (no mocks, no pytest)."""

from __future__ import annotations

import unittest


class TestFeaturesPackageImports(unittest.TestCase):
    def test_import_backend_api_features(self) -> None:
        import backend.api.features  # noqa: F401

