"""IND[C] rule: Very low color entropy on large images."""

from __future__ import annotations

from backend.domain.rules.shared import avg_entropy, pixels_from


RULE_ID = "LOW_COLOR_ENTROPY_LARGE_V1"
CATEGORY = "noise_texture"
RELIABILITY_CLASS = "IND[C]"

_MIN_PIXELS = 1_000_000
_MAX_ENTROPY = 4.2


def evaluate(*, signals: dict) -> dict:
    entropy = avg_entropy(signals)
    pixels = pixels_from(signals)
    if entropy is None or pixels is None:
        return {"triggered": False, "strength": 0.0, "notes": "Missing entropy/pixels."}
    triggered = entropy <= _MAX_ENTROPY and pixels >= _MIN_PIXELS
    return {
        "triggered": bool(triggered),
        "strength": 0.4 if triggered else 0.0,
        "notes": f"avg_entropy={entropy:.2f} pixels={pixels}",
    }
