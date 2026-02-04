"""IND[C] rule: Very low edge density on large images."""

from __future__ import annotations

from backend.domain.rules.shared import pixels_from


RULE_ID = "LOW_EDGE_DENSITY_HIGH_RES_V1"
CATEGORY = "noise_texture"
RELIABILITY_CLASS = "IND[C]"

_MAX_EDGE_DENSITY = 0.02
_MIN_PIXELS = 1_000_000


def evaluate(*, signals: dict) -> dict:
    edge_density = signals.get("edge_density")
    pixels = pixels_from(signals)
    if edge_density is None or pixels is None:
        return {"triggered": False, "strength": 0.0, "notes": "Missing edge_density/pixels."}
    triggered = edge_density <= _MAX_EDGE_DENSITY and pixels >= _MIN_PIXELS
    return {
        "triggered": bool(triggered),
        "strength": 0.4 if triggered else 0.0,
        "notes": f"edge_density={edge_density:.4f} pixels={pixels}",
    }
