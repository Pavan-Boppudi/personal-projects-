"""Feature test: call ready() handler directly (no mocks, no pytest)."""

from __future__ import annotations

import unittest

from backend.api.features._02_readiness_check._00_router import ready


class TestReadyHandler(unittest.TestCase):
    def test_ready_payload(self) -> None:
        payload = ready()
        self.assertTrue(payload["ready"])

