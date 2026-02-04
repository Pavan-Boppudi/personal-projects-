"""Smoke test for the rules package."""

from __future__ import annotations

import unittest


class TestRulesPackageImports(unittest.TestCase):
    def test_import_backend_domain_rules(self) -> None:
        import backend.domain.rules  # noqa: F401

