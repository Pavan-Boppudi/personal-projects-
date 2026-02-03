"""Unit tests for mouse bot detection scoring."""

from __future__ import annotations

import unittest

from .._03_scoring import MouseBotConfig, score_mouse_bot


def make_gesture(
    origin: float,
    duration: float = 100.0,
    path_length: float = 100.0,
    displacement: float = 100.0,
    peak_velocity: float = 1.0,
    peak_accel: float = 0.2,
    curvature_ratio: float = 1.0,
    tremor: float = 0.1,
    overshoot: float = 0.0,
    click_type: int = 0,
) -> list:
    avg_velocity = path_length / duration if duration > 0 else 0.0
    return [
        origin,
        duration,
        path_length,
        displacement,
        avg_velocity,
        peak_velocity,
        peak_accel,
        peak_accel,
        curvature_ratio,
        tremor,
        overshoot,
        click_type,
    ]


class MouseBotScoringTests(unittest.TestCase):
    """Scoring rules should trigger on synthetic data."""

    def test_overly_smooth_triggers(self) -> None:
        gestures = [make_gesture(i * 120.0, peak_accel=0.1, curvature_ratio=1.0) for i in range(12)]
        config = MouseBotConfig(min_events=5, jerk_cv_min=0.2, curvature_var_min=0.01)
        result = score_mouse_bot(gestures, config=config)
        self.assertTrue(result["rule_flags"]["MBOT-01"]["flag"])

    def test_straight_line_triggers(self) -> None:
        gestures = [make_gesture(i * 140.0, path_length=100.0, displacement=99.5) for i in range(10)]
        config = MouseBotConfig(min_events=5, straightness_mean_max=0.98)
        result = score_mouse_bot(gestures, config=config)
        self.assertTrue(result["rule_flags"]["MBOT-04"]["flag"])

    def test_fixed_click_cadence_triggers(self) -> None:
        gestures = [make_gesture(i * 200.0, click_type=1) for i in range(10)]
        config = MouseBotConfig(min_events=5, click_interval_cv_min=0.1)
        result = score_mouse_bot(gestures, config=config)
        self.assertTrue(result["rule_flags"]["MBOT-08"]["flag"])

    def test_gesture_template_reuse_triggers(self) -> None:
        gestures = [make_gesture(i * 180.0, path_length=80.0, displacement=60.0) for i in range(12)]
        config = MouseBotConfig(min_events=5, gesture_repeat_count=3)
        result = score_mouse_bot(gestures, config=config)
        self.assertTrue(result["rule_flags"]["MBOT-20"]["flag"])

    def test_duration_quantization_triggers(self) -> None:
        gestures = [make_gesture(i * 120.0, duration=100.0) for i in range(12)]
        config = MouseBotConfig(min_events=5, duration_mode_ratio_max=0.5, duration_bin_ms=10)
        result = score_mouse_bot(gestures, config=config)
        self.assertTrue(result["rule_flags"]["MBOT-23"]["flag"])

    def test_overshoot_missing_triggers(self) -> None:
        gestures = [
            make_gesture(i * 140.0, displacement=200.0, path_length=200.0, overshoot=0.0)
            for i in range(12)
        ]
        config = MouseBotConfig(
            min_events=5,
            overshoot_rate_min=0.5,
            overshoot_min_ratio=0.05,
            overshoot_long_displacement_min=100.0,
        )
        result = score_mouse_bot(gestures, config=config)
        self.assertTrue(result["rule_flags"]["MBOT-25"]["flag"])


if __name__ == "__main__":
    unittest.main()
