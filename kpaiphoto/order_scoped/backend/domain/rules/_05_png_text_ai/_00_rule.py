"""IND[D] rule: PNG text chunks include AI-related terms (weak signal)."""

from __future__ import annotations


RULE_ID = "PNG_TEXT_AI_KEYWORDS_V1"
CATEGORY = "metadata"
RELIABILITY_CLASS = "IND[D]"


def evaluate(*, signals: dict) -> dict:
    has_terms = bool(signals.get("png_text_has_ai_terms"))
    if not has_terms:
        return {"triggered": False, "strength": 0.0, "notes": "No AI terms in PNG text."}
    keys = signals.get("png_text_keys") or []
    return {
        "triggered": True,
        "strength": 0.4,
        "notes": f"PNG text keys={keys}",
    }
