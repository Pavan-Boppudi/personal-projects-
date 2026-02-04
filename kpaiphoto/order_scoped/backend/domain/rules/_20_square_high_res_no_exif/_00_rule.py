"""IND[D] rule: High-res square image with no EXIF (weak metadata signal)."""

from __future__ import annotations

from backend.domain.rules.shared import aspect_ratio, pixels_from


RULE_ID = "SQUARE_HIGH_RES_NO_EXIF_V1"
CATEGORY = "metadata"
RELIABILITY_CLASS = "IND[D]"

_MIN_PIXELS = 1_500_000
_MIN_RATIO = 0.95
_MAX_RATIO = 1.05


def evaluate(*, signals: dict) -> dict:
    ratio = aspect_ratio(signals)
    pixels = pixels_from(signals)
    exif_present = signals.get("exif_present")
    if ratio is None or pixels is None or exif_present is None:
        return {"triggered": False, "strength": 0.0, "notes": "Missing ratio/pixels/exif."}
    is_square = _MIN_RATIO <= ratio <= _MAX_RATIO
    triggered = is_square and (exif_present is False) and pixels >= _MIN_PIXELS
    return {
        "triggered": bool(triggered),
        "strength": 0.25 if triggered else 0.0,
        "notes": f"ratio={ratio:.3f} exif_present={exif_present} pixels={pixels}",
    }
