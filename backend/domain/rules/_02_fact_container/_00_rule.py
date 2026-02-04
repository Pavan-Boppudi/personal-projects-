"""FACT[B] rule: report detected container."""

from __future__ import annotations


RULE_ID = "FACT_FILE_CONTAINER_V1"
CATEGORY = "metadata"
RELIABILITY_CLASS = "FACT[B]"


def evaluate(*, signals: dict) -> dict:
    container = signals.get("container")
    return {
        "triggered": True,
        "strength": 1.0,
        "notes": f"Detected container={container}",
    }

