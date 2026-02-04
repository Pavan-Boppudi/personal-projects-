"""GATE[E] rule: missing dimensions."""

from __future__ import annotations


RULE_ID = "GATE_DIMENSIONS_UNKNOWN_V1"
CATEGORY = "quality"
RELIABILITY_CLASS = "GATE[E]"


def evaluate(*, signals: dict) -> dict:
    w = signals.get("width")
    h = signals.get("height")
    triggered = w is None or h is None
    return {
        "triggered": bool(triggered),
        "strength": 1.0 if triggered else 0.0,
        "notes": "Missing width/height; fail safe." if triggered else "Dimensions present.",
    }

