"""Unit tests for historical trust scoring."""

from __future__ import annotations

import unittest
from datetime import datetime, timezone

from .._03_scoring import HistoricalTrustConfig, score_historical_trust


class HistoricalTrustScoringTests(unittest.TestCase):
    """Verify key historical trust rules trigger as expected."""

    def test_known_device_triggers(self) -> None:
        now = datetime.now(timezone.utc)
        history = {
            "device_ids": {
                "items": {
                    "dev-1": {
                        "seen": 3,
                        "first_seen": (now.replace(hour=0)).isoformat(),
                        "last_seen": now.isoformat(),
                    }
                }
            }
        }
        context = {
            "device_id": "dev-1",
            "event_timestamp_ms": int(now.timestamp() * 1000),
        }
        config = HistoricalTrustConfig(min_history_days=0, min_sessions_trust=3)
        result = score_historical_trust(context, history, config)
        self.assertTrue(result["rule_flags"]["TRUST-01"]["flag"])

    def test_new_ip_triggers(self) -> None:
        now = datetime.now(timezone.utc)
        history = {"ips": {"items": {}}}
        context = {
            "ip": "203.0.113.10",
            "event_timestamp_ms": int(now.timestamp() * 1000),
        }
        config = HistoricalTrustConfig(min_history_days=0)
        result = score_historical_trust(context, history, config)
        self.assertTrue(result["rule_flags"]["TRUST-09"]["flag"])


if __name__ == "__main__":
    unittest.main()
