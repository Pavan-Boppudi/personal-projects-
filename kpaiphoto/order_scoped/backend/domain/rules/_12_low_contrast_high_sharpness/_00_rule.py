"""IND[C] rule: Low contrast but very sharp edges."""

from __future__ import annotations


RULE_ID = "LOW_CONTRAST_HIGH_SHARPNESS_V1"
CATEGORY = "noise_texture"
RELIABILITY_CLASS = "IND[C]"

_MAX_CONTRAST = 15.0
_MIN_SHARPNESS = 200.0


def evaluate(*, signals: dict) -> dict:
    contrast = signals.get("contrast")
    sharpness = signals.get("sharpness")
    if contrast is None or sharpness is None:
        return {"triggered": False, "strength": 0.0, "notes": "Missing contrast/sharpness."}
    triggered = contrast <= _MAX_CONTRAST and sharpness >= _MIN_SHARPNESS
    return {
        "triggered": bool(triggered),
        "strength": 0.45 if triggered else 0.0,
        "notes": f"contrast={contrast:.1f} sharpness={sharpness:.1f}",
    }
