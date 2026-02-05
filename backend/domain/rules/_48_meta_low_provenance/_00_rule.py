"""IND[D] rule: weak metadata provenance (missing EXIF + high-quality JPEG)."""

from __future__ import annotations

from backend.domain.rules.shared import pixels_from


RULE_ID = "META_LOW_PROVENANCE_V1"
CATEGORY = "metadata"
RELIABILITY_CLASS = "IND[D]"

_MIN_QUALITY = 99
_MIN_PIXELS = 40_000


def evaluate(*, signals: dict) -> dict:
    if signals.get("container") != "jpeg":
        return {"triggered": False, "strength": 0.0, "notes": "Not JPEG."}
    exif_present = signals.get("exif_present")
    if exif_present is True:
        return {"triggered": False, "strength": 0.0, "notes": "EXIF present."}
    quality = signals.get("jpeg_quality_estimate")
    pixels = pixels_from(signals)
    if quality is None or pixels is None:
        return {"triggered": False, "strength": 0.0, "notes": "Missing quality/pixels."}
    triggered = quality >= _MIN_QUALITY and pixels >= _MIN_PIXELS
    return {
        "triggered": bool(triggered),
        "strength": 0.05 if triggered else 0.0,
        "notes": f"exif_present={exif_present} quality={quality} pixels={pixels}",
    }
