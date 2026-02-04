"""Example rule implementation (placeholder)."""

from __future__ import annotations


RULE_ID = "EXAMPLE_RULE_V1"
CATEGORY = "metadata"
RELIABILITY_CLASS = "IND[D]"


def evaluate(*, signals: dict) -> dict:
    # Placeholder: never triggers.
    _ = signals
    return {
        "rule_id": RULE_ID,
        "decision": "not_triggered",
        "reasons": ["placeholder"],
        "triggered": False,
        "strength": 0.0,
        "notes": "placeholder",
    }
