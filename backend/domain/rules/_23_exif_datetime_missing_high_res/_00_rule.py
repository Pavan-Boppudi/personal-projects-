"""IND[D] rule: EXIF present but datetime missing on high-res images (weak signal)."""

from __future__ import annotations

from backend.domain.rules.shared import pixels_from


RULE_ID = "EXIF_DATETIME_MISSING_HIGH_RES_V1"
CATEGORY = "metadata"
RELIABILITY_CLASS = "IND[D]"

_MIN_PIXELS = 2_000_000


def evaluate(*, signals: dict) -> dict:
    exif_present = signals.get("exif_present")
    exif_datetime = signals.get("exif_datetime")
    pixels = pixels_from(signals)
    if pixels is None or exif_present is None:
        return {"triggered": False, "strength": 0.0, "notes": "Missing pixels."}
    triggered = (exif_present is True) and exif_datetime is None and pixels >= _MIN_PIXELS
    return {
        "triggered": bool(triggered),
        "strength": 0.2 if triggered else 0.0,
        "notes": f"exif_present={exif_present} exif_datetime={exif_datetime} pixels={pixels}",
    }
