"""IND[C] rule: Very low JPEG quality but high sharpness."""

from __future__ import annotations


RULE_ID = "JPEG_ULTRA_LOW_QUALITY_SHARP_V1"
CATEGORY = "compression"
RELIABILITY_CLASS = "IND[C]"

_MAX_QUALITY = 35
_MIN_SHARPNESS = 250.0


def evaluate(*, signals: dict) -> dict:
    if signals.get("container") != "jpeg":
        return {"triggered": False, "strength": 0.0, "notes": "Not JPEG."}
    quality = signals.get("jpeg_quality_estimate")
    sharpness = signals.get("sharpness")
    if quality is None or sharpness is None:
        return {"triggered": False, "strength": 0.0, "notes": "Missing inputs."}
    triggered = quality <= _MAX_QUALITY and sharpness >= _MIN_SHARPNESS
    return {
        "triggered": bool(triggered),
        "strength": 0.45 if triggered else 0.0,
        "notes": f"quality={quality} sharpness={sharpness:.1f}",
    }
