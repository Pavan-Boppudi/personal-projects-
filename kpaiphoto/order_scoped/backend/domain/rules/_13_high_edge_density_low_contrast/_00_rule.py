"""IND[C] rule: High edge density with low contrast."""

from __future__ import annotations


RULE_ID = "HIGH_EDGE_DENSITY_LOW_CONTRAST_V1"
CATEGORY = "noise_texture"
RELIABILITY_CLASS = "IND[C]"

_MIN_EDGE_DENSITY = 0.25
_MAX_CONTRAST = 20.0


def evaluate(*, signals: dict) -> dict:
    edge_density = signals.get("edge_density")
    contrast = signals.get("contrast")
    if edge_density is None or contrast is None:
        return {"triggered": False, "strength": 0.0, "notes": "Missing edge_density/contrast."}
    triggered = edge_density >= _MIN_EDGE_DENSITY and contrast <= _MAX_CONTRAST
    return {
        "triggered": bool(triggered),
        "strength": 0.45 if triggered else 0.0,
        "notes": f"edge_density={edge_density:.3f} contrast={contrast:.1f}",
    }
