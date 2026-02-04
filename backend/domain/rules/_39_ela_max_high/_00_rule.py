"""IND[C] rule: ELA max unusually high (compression inconsistencies)."""

from __future__ import annotations

from backend.domain.rules.shared import pixels_from


RULE_ID = "ELA_MAX_HIGH_V1"
CATEGORY = "integrity"
RELIABILITY_CLASS = "IND[C]"

_MIN_ELA_MAX = 15.0
_MIN_PIXELS = 40_000


def evaluate(*, signals: dict) -> dict:
    ela_max = signals.get("ela_max")
    pixels = pixels_from(signals)
    if ela_max is None or pixels is None:
        return {"triggered": False, "strength": 0.0, "notes": "Missing ela_max/pixels."}
    triggered = ela_max >= _MIN_ELA_MAX and pixels >= _MIN_PIXELS
    return {
        "triggered": bool(triggered),
        "strength": 0.6 if triggered else 0.0,
        "notes": f"ela_max={ela_max:.2f} pixels={pixels}",
    }
