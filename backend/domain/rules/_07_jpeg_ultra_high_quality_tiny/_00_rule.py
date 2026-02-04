"""IND[D] rule: JPEG ultra-high quality but unusually small per pixel (weak signal)."""

from __future__ import annotations

from backend.domain.rules.shared import pixels_from


RULE_ID = "JPEG_ULTRA_HIGH_QUALITY_TINY_V1"
CATEGORY = "compression"
RELIABILITY_CLASS = "IND[D]"

_MIN_PIXELS = 1_000_000
_MAX_RATIO = 0.35
_MIN_QUALITY = 95


def evaluate(*, signals: dict) -> dict:
    if signals.get("container") != "jpeg":
        return {"triggered": False, "strength": 0.0, "notes": "Not JPEG."}
    quality = signals.get("jpeg_quality_estimate")
    ratio = signals.get("compression_ratio")
    pixels = pixels_from(signals)
    if quality is None or ratio is None or pixels is None:
        return {"triggered": False, "strength": 0.0, "notes": "Missing inputs."}
    triggered = quality >= _MIN_QUALITY and ratio < _MAX_RATIO and pixels >= _MIN_PIXELS
    return {
        "triggered": bool(triggered),
        "strength": 0.35 if triggered else 0.0,
        "notes": f"quality={quality} ratio={ratio:.3f} pixels={pixels}",
    }
