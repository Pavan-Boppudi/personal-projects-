"""Rules engine runs and returns stable keys."""

from __future__ import annotations

import unittest

from backend.domain.rules_engine._00_engine import evaluate_rules


class TestEngineRuns(unittest.TestCase):
    def test_evaluate_rules_returns_version_and_report(self) -> None:
        version, report = evaluate_rules(signals={"container": "png", "width": 1, "height": 1})
        self.assertIsInstance(version, str)
        self.assertIn("triggered_rules", report)
        self.assertIn("coverage", report)

