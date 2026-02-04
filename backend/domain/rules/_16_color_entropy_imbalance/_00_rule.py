"""IND[C] rule: Strong entropy imbalance across channels."""

from __future__ import annotations

from backend.domain.rules.shared import avg_entropy, entropy_range


RULE_ID = "COLOR_ENTROPY_IMBALANCE_V1"
CATEGORY = "noise_texture"
RELIABILITY_CLASS = "IND[C]"

_MIN_RANGE = 2.2
_MAX_AVG = 6.0


def evaluate(*, signals: dict) -> dict:
    avg_ent = avg_entropy(signals)
    ent_range = entropy_range(signals)
    if avg_ent is None or ent_range is None:
        return {"triggered": False, "strength": 0.0, "notes": "Missing entropy."}
    triggered = ent_range >= _MIN_RANGE and avg_ent <= _MAX_AVG
    return {
        "triggered": bool(triggered),
        "strength": 0.35 if triggered else 0.0,
        "notes": f"avg_entropy={avg_ent:.2f} range={ent_range:.2f}",
    }
