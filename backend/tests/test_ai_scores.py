"""Unit tests for AI score aggregation."""

from __future__ import annotations

import unittest

from backend.api.features._34_ai_scores._02_service import compute_ai_scores, persist_ai_scores
from backend.api.db.models import AiScoreSummary
from backend.tests._utils import ApiTestBase


class AiScoreTests(ApiTestBase):
    """Validate AI score aggregation behavior."""

    def test_ai_score_overall_and_level(self) -> None:
        org = self.create_org()
        workspace = self.create_workspace(org["id"])
        user = self.create_user(org["id"], workspace["id"])

        with self.app.state.sessionmaker() as db:
            scores = compute_ai_scores(
                db,
                session_id="sess-1",
                session_pulse=1,
                org_id=org["id"],
                workspace_id=workspace["id"],
                user_id=user["id"],
                keyboard_vector_id=None,
                mouse_vector_id=None,
                keyboard_bot_score=10.0,
                mouse_bot_score=52.0,
                device_network_bot_score=20.0,
            )
            self.assertEqual(scores["overall_score_100"], 52.0)
            self.assertEqual(scores["anomaly_level"], "medium")

            record_id = persist_ai_scores(
                db,
                session_id="sess-1",
                session_pulse=1,
                org_id=org["id"],
                workspace_id=workspace["id"],
                user_id=user["id"],
                scores=scores,
            )
            record = db.get(AiScoreSummary, record_id)
            self.assertIsNotNone(record)
            assert record is not None
            self.assertEqual(record.overall_score_100, 52.0)


if __name__ == "__main__":
    unittest.main()
