"""IND[C] rule: JPEG quality is unusually high (possible AI export/compression signature)."""

from __future__ import annotations

from backend.domain.rules.shared import pixels_from


RULE_ID = "JPEG_QUALITY_HIGH_V1"
CATEGORY = "compression"
RELIABILITY_CLASS = "IND[C]"

_MIN_QUALITY = 90
_MIN_PIXELS = 40_000


def evaluate(*, signals: dict) -> dict:
    if signals.get("container") != "jpeg":
        return {"triggered": False, "strength": 0.0, "notes": "Not JPEG."}
    quality = signals.get("jpeg_quality_estimate")
    pixels = pixels_from(signals)
    if quality is None or pixels is None:
        return {"triggered": False, "strength": 0.0, "notes": "Missing quality/pixels."}
    triggered = quality >= _MIN_QUALITY and pixels >= _MIN_PIXELS
    return {
        "triggered": bool(triggered),
        "strength": 0.7 if triggered else 0.0,
        "notes": f"quality={quality} pixels={pixels}",
    }
