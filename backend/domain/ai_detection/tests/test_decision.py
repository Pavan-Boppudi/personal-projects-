"""Unit tests for AI detection decision logic."""

from __future__ import annotations

import unittest

from backend.domain.ai_detection._00_config import AiDetectionConfig
from backend.domain.ai_detection._30_decide import decide_ai_generated


class TestAiDetectionDecision(unittest.TestCase):
    def setUp(self) -> None:
        self.cfg = AiDetectionConfig(
            high_threshold=0.7,
            low_threshold=0.3,
            extreme_margin=0.15,
            tta_min_scores=3,
            stability_max_std=0.12,
            stability_max_range=0.4,
        )

    def test_verified_ai_from_provenance(self) -> None:
        decision = decide_ai_generated(
            provenance={"validated": True, "ai_generated": True},
            model_score=0.1,
            tta_result=None,
            config=self.cfg,
        )
        self.assertEqual(decision["label"], "verified_ai")

    def test_stable_high_score(self) -> None:
        decision = decide_ai_generated(
            provenance={},
            model_score=0.8,
            tta_result={"median": 0.82, "stable": True},
            config=self.cfg,
        )
        self.assertEqual(decision["label"], "likely_ai")

    def test_stable_low_score(self) -> None:
        decision = decide_ai_generated(
            provenance={},
            model_score=0.1,
            tta_result={"median": 0.22, "stable": True},
            config=self.cfg,
        )
        self.assertEqual(decision["label"], "likely_real")

    def test_unstable_scores_unknown(self) -> None:
        decision = decide_ai_generated(
            provenance={},
            model_score=0.5,
            tta_result={"median": 0.5, "stable": False},
            config=self.cfg,
        )
        self.assertEqual(decision["label"], "unknown")

    def test_extreme_without_tta(self) -> None:
        decision = decide_ai_generated(
            provenance={},
            model_score=0.9,
            tta_result=None,
            config=self.cfg,
        )
        self.assertEqual(decision["label"], "likely_ai")


if __name__ == "__main__":
    unittest.main()
