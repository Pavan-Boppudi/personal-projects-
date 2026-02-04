"""Deterministic decisioning (v1)."""

from __future__ import annotations

from backend.domain.config._00_models import WorkflowConfig


DECISION_VERSION = "v1"

_INDICATOR_WEIGHTS = {
    "IND[C]": 1.0,
    "IND[D]": 0.6,
}


def score_and_decide(*, rule_report: dict, config: WorkflowConfig, model_score: float | None = None) -> dict:
    triggered = rule_report.get("triggered_rules", [])
    reason_codes = [r["rule_id"] for r in triggered]
    gate_hits = [r for r in triggered if r.get("reliability_class") == "GATE[E]"]

    if gate_hits:
        return {
            "decision_version": DECISION_VERSION,
            "label": "insufficient_evidence",
            "risk_score": 0.0,
            "confidence": 0.1,
            "evidence_grade": "E",
            "recommended_action": "request_more_proof",
            "reason_codes": reason_codes,
        }

    indicators_c = [r for r in triggered if r.get("reliability_class") == "IND[C]"]
    indicators_d = [r for r in triggered if r.get("reliability_class") == "IND[D]"]

    weighted_strength = 0.0
    for rule in indicators_c + indicators_d:
        weight = _INDICATOR_WEIGHTS.get(rule.get("reliability_class"), 0.0)
        weighted_strength += weight * float(rule.get("strength", 0.0))

    # Normalize to a conservative 0..1 risk score (rules-first MVP).
    rule_risk = min(1.0, weighted_strength / 1.5)
    risk_score = rule_risk
    if model_score is not None:
        risk_score = min(1.0, (1 - config.model_weight) * rule_risk + config.model_weight * model_score)

    categories_c = {r.get("category") for r in indicators_c if r.get("category")}
    categories_d = {r.get("category") for r in indicators_d if r.get("category")}

    if len(categories_c) >= 2:
        evidence_grade = "C"
    elif indicators_c or len(categories_d) >= 2:
        evidence_grade = "D"
    else:
        evidence_grade = "B"

    # If the model strongly suggests tampering, lift evidence grade to allow actions.
    if model_score is not None:
        if model_score >= config.block_threshold:
            evidence_grade = "C"
        elif model_score >= config.review_threshold and evidence_grade == "B":
            evidence_grade = "D"

    if risk_score >= config.block_threshold and evidence_grade == "C":
        action = "block"
        label = "likely_tampered"
        confidence = 0.8
    elif risk_score >= config.review_threshold and evidence_grade in {"C", "D"}:
        action = "review"
        label = "suspicious"
        confidence = 0.6
    else:
        action = "allow"
        label = "no_strong_signal"
        confidence = 0.5

    return {
        "decision_version": DECISION_VERSION,
        "label": label,
        "risk_score": round(float(risk_score), 3),
        "rule_risk_score": round(float(rule_risk), 3),
        "model_score": round(float(model_score), 3) if model_score is not None else None,
        "confidence": round(float(confidence), 3),
        "evidence_grade": evidence_grade,
        "recommended_action": action,
        "reason_codes": reason_codes,
    }
