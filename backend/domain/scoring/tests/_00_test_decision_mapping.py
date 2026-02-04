"""Decision mapping tests."""

from __future__ import annotations

import unittest

from backend.domain.config._00_models import WorkflowConfig
from backend.domain.scoring._00_decision import score_and_decide


class TestDecisionMapping(unittest.TestCase):
    def test_gate_forces_insufficient(self) -> None:
        out = score_and_decide(
            rule_report={"triggered_rules": [{"rule_id": "X", "reliability_class": "GATE[E]"}]},
            config=WorkflowConfig(),
        )
        self.assertEqual(out["label"], "insufficient_evidence")
        self.assertEqual(out["recommended_action"], "request_more_proof")

    def test_corrobated_categories_grade_c(self) -> None:
        out = score_and_decide(
            rule_report={
                "triggered_rules": [
                    {
                        "rule_id": "A",
                        "category": "compression",
                        "reliability_class": "IND[C]",
                        "strength": 0.6,
                    },
                    {
                        "rule_id": "B",
                        "category": "noise_texture",
                        "reliability_class": "IND[C]",
                        "strength": 0.6,
                    },
                ]
            },
            config=WorkflowConfig(review_threshold=0.5, block_threshold=0.9),
        )
        self.assertEqual(out["evidence_grade"], "C")
        self.assertEqual(out["recommended_action"], "review")

    def test_single_indicator_grade_d(self) -> None:
        out = score_and_decide(
            rule_report={
                "triggered_rules": [
                    {
                        "rule_id": "A",
                        "category": "compression",
                        "reliability_class": "IND[C]",
                        "strength": 0.5,
                    }
                ]
            },
            config=WorkflowConfig(),
        )
        self.assertEqual(out["evidence_grade"], "D")
