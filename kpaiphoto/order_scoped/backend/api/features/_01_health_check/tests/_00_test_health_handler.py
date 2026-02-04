"""Feature test: call health() handler directly (no mocks, no pytest)."""

from __future__ import annotations

import unittest

from backend.api.features._01_health_check._00_router import health


class TestHealthHandler(unittest.TestCase):
    def test_health_payload(self) -> None:
        payload = health()
        self.assertEqual(payload["status"], "ok")
        self.assertIn("service", payload)

