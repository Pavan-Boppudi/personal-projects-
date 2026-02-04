"""Feature test: call metrics() handler directly (no mocks, no pytest)."""

from __future__ import annotations

import unittest

from backend.api.features._03_app_metrics._00_router import metrics


class TestMetricsHandler(unittest.TestCase):
    def test_metrics_content_type(self) -> None:
        resp = metrics()
        self.assertIn("text/plain", resp.media_type)

