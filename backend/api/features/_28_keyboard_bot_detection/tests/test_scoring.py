"""Unit tests for keyboard bot detection scoring."""

from __future__ import annotations

import unittest

from .._03_scoring import KEY_FLAGS, KeyboardBotConfig, score_keyboard_bot


def make_event(ts_keydown: float, dwell: float, flags: int = 0, zone_id: int = 1) -> list:
    return [
        zone_id,
        "ALPHA",
        "ALPHA",
        0.0,
        ts_keydown,
        ts_keydown + dwell,
        0.5,
        "STD",
        flags,
    ]


class KeyboardBotScoringTests(unittest.TestCase):
    """Scoring rules should trigger on synthetic data."""

    def test_low_dwell_cv_triggers(self) -> None:
        events = [make_event(i * 150.0, 100.0) for i in range(12)]
        config = KeyboardBotConfig(min_events=5, cv_min=0.2)
        result = score_keyboard_bot(events, config=config)
        self.assertTrue(result["rule_flags"]["KBOT-01"]["flag"])

    def test_high_dwell_cv_triggers(self) -> None:
        dwell = [10.0, 500.0, 900.0, 50.0, 800.0, 20.0, 700.0, 40.0]
        events = [make_event(i * 200.0, dwell[i % len(dwell)]) for i in range(12)]
        config = KeyboardBotConfig(min_events=5, cv_max=0.5)
        result = score_keyboard_bot(events, config=config)
        self.assertTrue(result["rule_flags"]["KBOT-02"]["flag"])

    def test_periodicity_triggers(self) -> None:
        events = [make_event(i * 100.0, 60.0) for i in range(15)]
        config = KeyboardBotConfig(min_events=5, fft_peak_ratio=0.5)
        result = score_keyboard_bot(events, config=config)
        self.assertTrue(result["rule_flags"]["KBOT-07"]["flag"])

    def test_untrusted_rate_triggers(self) -> None:
        flags = KEY_FLAGS["UNTRUSTED"]
        events = [make_event(i * 140.0, 80.0, flags=flags) for i in range(10)]
        config = KeyboardBotConfig(min_events=5, untrusted_max=0.1)
        result = score_keyboard_bot(events, config=config)
        self.assertTrue(result["rule_flags"]["KBOT-15"]["flag"])

    def test_quantized_timing_grid_triggers(self) -> None:
        events = [make_event(i * 100.0, 60.0) for i in range(12)]
        config = KeyboardBotConfig(min_events=5, quantization_ratio_max=0.4)
        result = score_keyboard_bot(events, config=config)
        self.assertTrue(result["rule_flags"]["KBOT-24"]["flag"])

    def test_near_zero_dwell_ratio_triggers(self) -> None:
        events = [make_event(i * 120.0, 2.0) for i in range(12)]
        config = KeyboardBotConfig(min_events=5, min_dwell_ms=5.0, min_dwell_ratio_max=0.2)
        result = score_keyboard_bot(events, config=config)
        self.assertTrue(result["rule_flags"]["KBOT-25"]["flag"])

    def test_overlap_ratio_triggers(self) -> None:
        events = [make_event(i * 50.0, 120.0) for i in range(12)]
        config = KeyboardBotConfig(min_events=5, overlap_ratio_max=0.2)
        result = score_keyboard_bot(events, config=config)
        self.assertTrue(result["rule_flags"]["KBOT-26"]["flag"])

    def test_inverted_keyup_timing_triggers(self) -> None:
        events = [make_event(i * 110.0, -20.0) for i in range(12)]
        config = KeyboardBotConfig(min_events=5, negative_dwell_ratio_max=0.2)
        result = score_keyboard_bot(events, config=config)
        self.assertTrue(result["rule_flags"]["KBOT-27"]["flag"])


if __name__ == "__main__":
    unittest.main()
