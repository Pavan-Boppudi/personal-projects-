"""IND[D] rule: PNG shows screenshot-like texture/edge profile."""

from __future__ import annotations

from backend.domain.rules.shared import avg_entropy, max_std, pixels_from


RULE_ID = "PNG_SCREENSHOT_LIKE_V1"
CATEGORY = "laundering"
RELIABILITY_CLASS = "IND[D]"

_MIN_PIXELS = 300_000
_MAX_ENTROPY = 7.4
_MAX_STD = 56.0
_MIN_EDGE_DENSITY = 0.16


def evaluate(*, signals: dict) -> dict:
    if signals.get("container") != "png":
        return {"triggered": False, "strength": 0.0, "notes": "Not PNG."}
    entropy = avg_entropy(signals)
    std_max = max_std(signals)
    edge_density = signals.get("edge_density")
    pixels = pixels_from(signals)
    if entropy is None or std_max is None or edge_density is None or pixels is None:
        return {"triggered": False, "strength": 0.0, "notes": "Missing entropy/std/edge_density/pixels."}
    triggered = (
        entropy <= _MAX_ENTROPY
        and std_max <= _MAX_STD
        and edge_density >= _MIN_EDGE_DENSITY
        and pixels >= _MIN_PIXELS
    )
    return {
        "triggered": bool(triggered),
        "strength": 0.3 if triggered else 0.0,
        "notes": f"avg_entropy={entropy:.2f} std_max={std_max:.1f} edge_density={edge_density:.3f} pixels={pixels}",
    }
