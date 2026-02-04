"""IND[C] rule: Extreme JPEG blockiness (strong grid artifacts)."""

from __future__ import annotations

from backend.domain.rules.shared import pixels_from


RULE_ID = "JPEG_BLOCKINESS_STRONG_V1"
CATEGORY = "compression"
RELIABILITY_CLASS = "IND[C]"

_MIN_BLOCKINESS = 0.008
_MIN_PIXELS = 500_000


def evaluate(*, signals: dict) -> dict:
    if signals.get("container") != "jpeg":
        return {"triggered": False, "strength": 0.0, "notes": "Not JPEG."}
    blockiness = signals.get("jpeg_blockiness")
    pixels = pixels_from(signals)
    if blockiness is None or pixels is None:
        return {"triggered": False, "strength": 0.0, "notes": "Missing blockiness/pixels."}
    triggered = blockiness >= _MIN_BLOCKINESS and pixels >= _MIN_PIXELS
    return {
        "triggered": bool(triggered),
        "strength": 0.7 if triggered else 0.0,
        "notes": f"blockiness={blockiness:.3f} pixels={pixels}",
    }
