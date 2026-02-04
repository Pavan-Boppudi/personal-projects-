"""Decision logic for AI-generated detection."""

from __future__ import annotations

from backend.domain.ai_detection._00_config import AiDetectionConfig


def decide_ai_generated(
    *,
    provenance: dict | None,
    model_score: float | None,
    tta_result: dict | None,
    config: AiDetectionConfig,
) -> dict:
    """Return an AI-generated decision with conservative defaults."""
    provenance = provenance or {}

    if provenance.get("validated") is True and provenance.get("ai_generated") is True:
        return {
            "label": "verified_ai",
            "confidence": 0.98,
            "reason": "c2pa_validated_ai",
            "score": None,
            "score_source": None,
            "stable": True,
        }

    score = None
    score_source = None
    stable = None

    if tta_result and tta_result.get("median") is not None:
        score = float(tta_result["median"])
        score_source = "tta_median"
        stable = bool(tta_result.get("stable"))
    elif model_score is not None:
        score = float(model_score)
        score_source = "model_score"
        stable = None

    if score is None:
        return {
            "label": "unknown",
            "confidence": 0.3,
            "reason": "no_model_score",
            "score": None,
            "score_source": score_source,
            "stable": stable,
        }

    if stable:
        if score >= config.high_threshold:
            return _decision("likely_ai", 0.85, "stable_high_score", score, score_source, stable)
        if score <= config.low_threshold:
            return _decision("likely_real", 0.85, "stable_low_score", score, score_source, stable)
        return _decision("unknown", 0.4, "stable_borderline", score, score_source, stable)

    # If unstable or no TTA, only allow calls when scores are extreme.
    unstable_high = config.high_threshold + config.extreme_margin
    unstable_low = config.low_threshold - config.extreme_margin
    if score >= unstable_high:
        return _decision("likely_ai", 0.6, "unstable_high_score", score, score_source, stable)
    if score <= unstable_low:
        return _decision("likely_real", 0.6, "unstable_low_score", score, score_source, stable)

    reason = "unstable_scores" if tta_result else "no_tta"
    return _decision("unknown", 0.35, reason, score, score_source, stable)


def _decision(label: str, confidence: float, reason: str, score: float, source: str | None, stable: bool | None) -> dict:
    return {
        "label": label,
        "confidence": round(float(confidence), 3),
        "reason": reason,
        "score": round(float(score), 6),
        "score_source": source,
        "stable": stable,
    }
