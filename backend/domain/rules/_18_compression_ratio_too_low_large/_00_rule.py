"""IND[C] rule: Unusually low bytes per pixel on large images."""

from __future__ import annotations

from backend.domain.rules.shared import pixels_from


RULE_ID = "COMPRESSION_RATIO_TOO_LOW_LARGE_V1"
CATEGORY = "compression"
RELIABILITY_CLASS = "IND[C]"

_MAX_RATIO = 0.2
_MIN_PIXELS = 2_000_000


def evaluate(*, signals: dict) -> dict:
    ratio = signals.get("compression_ratio")
    pixels = pixels_from(signals)
    if ratio is None or pixels is None:
        return {"triggered": False, "strength": 0.0, "notes": "Missing ratio/pixels."}
    triggered = ratio <= _MAX_RATIO and pixels >= _MIN_PIXELS
    return {
        "triggered": bool(triggered),
        "strength": 0.45 if triggered else 0.0,
        "notes": f"ratio={ratio:.3f} pixels={pixels}",
    }
