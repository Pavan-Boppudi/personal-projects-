"""Smoke tests for router composition (no mocks, no pytest)."""

from __future__ import annotations

import unittest

from backend.api.api._00_v1_router import v1_router


class TestV1RouterImports(unittest.TestCase):
    def test_router_has_prefix(self) -> None:
        self.assertEqual(v1_router.prefix, "/v1")

