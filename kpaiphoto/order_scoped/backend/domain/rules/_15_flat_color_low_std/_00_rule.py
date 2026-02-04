"""IND[C] rule: Extremely low color variance."""

from __future__ import annotations

from backend.domain.rules.shared import max_std


RULE_ID = "FLAT_COLOR_LOW_STD_V1"
CATEGORY = "noise_texture"
RELIABILITY_CLASS = "IND[C]"

_MAX_STD = 8.0
_MAX_CONTRAST = 8.0


def evaluate(*, signals: dict) -> dict:
    std_max = max_std(signals)
    contrast = signals.get("contrast")
    if std_max is None or contrast is None:
        return {"triggered": False, "strength": 0.0, "notes": "Missing std/contrast."}
    triggered = std_max <= _MAX_STD and contrast <= _MAX_CONTRAST
    return {
        "triggered": bool(triggered),
        "strength": 0.35 if triggered else 0.0,
        "notes": f"std_max={std_max:.1f} contrast={contrast:.1f}",
    }
