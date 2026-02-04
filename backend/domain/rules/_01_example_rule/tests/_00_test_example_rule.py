"""Example rule tests."""

from __future__ import annotations

import unittest

from backend.domain.rules._01_example_rule._00_rule import evaluate


class TestExampleRule(unittest.TestCase):
    def test_returns_expected_shape(self) -> None:
        out = evaluate(signals={})
        self.assertIn("rule_id", out)
        self.assertIn("decision", out)
        self.assertIn("reasons", out)

