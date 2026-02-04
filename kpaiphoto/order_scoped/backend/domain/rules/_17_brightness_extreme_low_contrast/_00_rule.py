"""IND[D] rule: Extreme brightness with low contrast (weak quality signal)."""

from __future__ import annotations


RULE_ID = "BRIGHTNESS_EXTREME_LOW_CONTRAST_V1"
CATEGORY = "quality"
RELIABILITY_CLASS = "IND[D]"

_MIN_BRIGHTNESS = 15.0
_MAX_BRIGHTNESS = 240.0
_MAX_CONTRAST = 10.0


def evaluate(*, signals: dict) -> dict:
    brightness = signals.get("brightness")
    contrast = signals.get("contrast")
    if brightness is None or contrast is None:
        return {"triggered": False, "strength": 0.0, "notes": "Missing brightness/contrast."}
    extreme = brightness <= _MIN_BRIGHTNESS or brightness >= _MAX_BRIGHTNESS
    triggered = extreme and contrast <= _MAX_CONTRAST
    return {
        "triggered": bool(triggered),
        "strength": 0.25 if triggered else 0.0,
        "notes": f"brightness={brightness:.1f} contrast={contrast:.1f}",
    }
