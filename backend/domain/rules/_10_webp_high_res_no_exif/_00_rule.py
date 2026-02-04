"""IND[D] rule: High-res WebP lacks EXIF (weak metadata signal)."""

from __future__ import annotations

from backend.domain.rules.shared import pixels_from


RULE_ID = "WEBP_HIGH_RES_NO_EXIF_V1"
CATEGORY = "metadata"
RELIABILITY_CLASS = "IND[D]"

_MIN_PIXELS = 1_000_000


def evaluate(*, signals: dict) -> dict:
    if signals.get("container") != "webp":
        return {"triggered": False, "strength": 0.0, "notes": "Not WebP."}
    exif_present = signals.get("exif_present")
    pixels = pixels_from(signals)
    if pixels is None or exif_present is None:
        return {"triggered": False, "strength": 0.0, "notes": "Missing pixels."}
    triggered = (exif_present is False) and pixels >= _MIN_PIXELS
    return {
        "triggered": bool(triggered),
        "strength": 0.25 if triggered else 0.0,
        "notes": f"exif_present={exif_present} pixels={pixels}",
    }
