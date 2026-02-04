"""IND[D] rule: JPEG quantization table deviates strongly from standard scaling."""

from __future__ import annotations

from backend.domain.rules.shared import pixels_from


RULE_ID = "JPEG_QUANT_TABLE_ANOMALY_V1"
CATEGORY = "compression"
RELIABILITY_CLASS = "IND[D]"

_MIN_RATIO_STD = 0.5
_MIN_PIXELS = 200_000


def evaluate(*, signals: dict) -> dict:
    if signals.get("container") != "jpeg":
        return {"triggered": False, "strength": 0.0, "notes": "Not JPEG."}
    ratio_std = signals.get("jpeg_qtable_ratio_std")
    pixels = pixels_from(signals)
    if ratio_std is None or pixels is None:
        return {"triggered": False, "strength": 0.0, "notes": "Missing ratio_std/pixels."}
    triggered = ratio_std >= _MIN_RATIO_STD and pixels >= _MIN_PIXELS
    return {
        "triggered": bool(triggered),
        "strength": 0.3 if triggered else 0.0,
        "notes": f"qtable_ratio_std={ratio_std:.3f} pixels={pixels}",
    }
