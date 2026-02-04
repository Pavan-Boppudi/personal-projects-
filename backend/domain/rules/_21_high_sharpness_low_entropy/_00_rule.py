"""IND[C] rule: High sharpness with low color entropy."""

from __future__ import annotations

from backend.domain.rules.shared import avg_entropy


RULE_ID = "HIGH_SHARPNESS_LOW_ENTROPY_V1"
CATEGORY = "noise_texture"
RELIABILITY_CLASS = "IND[C]"

_MIN_SHARPNESS = 250.0
_MAX_ENTROPY = 4.8


def evaluate(*, signals: dict) -> dict:
    sharpness = signals.get("sharpness")
    entropy = avg_entropy(signals)
    if sharpness is None or entropy is None:
        return {"triggered": False, "strength": 0.0, "notes": "Missing sharpness/entropy."}
    triggered = sharpness >= _MIN_SHARPNESS and entropy <= _MAX_ENTROPY
    return {
        "triggered": bool(triggered),
        "strength": 0.45 if triggered else 0.0,
        "notes": f"sharpness={sharpness:.1f} avg_entropy={entropy:.2f}",
    }
