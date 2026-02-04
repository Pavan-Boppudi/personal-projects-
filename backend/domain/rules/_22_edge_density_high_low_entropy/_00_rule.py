"""IND[C] rule: High edge density with low color entropy."""

from __future__ import annotations

from backend.domain.rules.shared import avg_entropy


RULE_ID = "EDGE_DENSITY_HIGH_LOW_ENTROPY_V1"
CATEGORY = "noise_texture"
RELIABILITY_CLASS = "IND[C]"

_MIN_EDGE_DENSITY = 0.3
_MAX_ENTROPY = 4.5


def evaluate(*, signals: dict) -> dict:
    edge_density = signals.get("edge_density")
    entropy = avg_entropy(signals)
    if edge_density is None or entropy is None:
        return {"triggered": False, "strength": 0.0, "notes": "Missing edge_density/entropy."}
    triggered = edge_density >= _MIN_EDGE_DENSITY and entropy <= _MAX_ENTROPY
    return {
        "triggered": bool(triggered),
        "strength": 0.45 if triggered else 0.0,
        "notes": f"edge_density={edge_density:.3f} avg_entropy={entropy:.2f}",
    }
