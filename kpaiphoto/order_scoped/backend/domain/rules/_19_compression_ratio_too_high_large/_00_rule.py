"""IND[D] rule: Unusually high bytes per pixel on large images (weak signal)."""

from __future__ import annotations

from backend.domain.rules.shared import pixels_from


RULE_ID = "COMPRESSION_RATIO_TOO_HIGH_LARGE_V1"
CATEGORY = "compression"
RELIABILITY_CLASS = "IND[D]"

_MIN_RATIO = 5.0
_MIN_PIXELS = 1_000_000


def evaluate(*, signals: dict) -> dict:
    ratio = signals.get("compression_ratio")
    pixels = pixels_from(signals)
    if ratio is None or pixels is None:
        return {"triggered": False, "strength": 0.0, "notes": "Missing ratio/pixels."}
    triggered = ratio >= _MIN_RATIO and pixels >= _MIN_PIXELS
    return {
        "triggered": bool(triggered),
        "strength": 0.25 if triggered else 0.0,
        "notes": f"ratio={ratio:.2f} pixels={pixels}",
    }
