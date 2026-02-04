"""Rate limiter behavior tests (no mocks, no pytest)."""

from __future__ import annotations

import unittest

from backend.api.core._10_rate_limit import InMemoryFixedWindowRateLimiter


class TestRateLimiter(unittest.TestCase):
    def test_blocks_after_capacity_within_window(self) -> None:
        limiter = InMemoryFixedWindowRateLimiter(capacity=2, window_seconds=60)

        d1 = limiter.allow("k", now=0.0)
        d2 = limiter.allow("k", now=1.0)
        d3 = limiter.allow("k", now=2.0)

        self.assertTrue(d1.allowed)
        self.assertTrue(d2.allowed)
        self.assertFalse(d3.allowed)
        self.assertEqual(d3.remaining, 0)

    def test_resets_in_new_window(self) -> None:
        limiter = InMemoryFixedWindowRateLimiter(capacity=1, window_seconds=10)

        self.assertTrue(limiter.allow("k", now=0.0).allowed)
        self.assertFalse(limiter.allow("k", now=1.0).allowed)

        # New window starts at t=10
        self.assertTrue(limiter.allow("k", now=10.0).allowed)

