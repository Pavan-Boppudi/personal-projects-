"""Step: run lightweight model inference for AI-generated/edited detection."""

from __future__ import annotations

from backend.domain.config._10_store import InMemoryConfigStore
from backend.domain.models._20_infer import infer_model
from backend.domain.rules_engine._00_engine import evaluate_rules
from backend.domain.scoring._00_decision import score_and_decide
from backend.domain.signals._00_extract import extract_signals

_LABEL_MAP = {
    "ai_generated": {
        "likely_tampered": "likely_ai_generated",
        "suspicious": "suspicious_ai_generated",
    },
    "ai_edited": {
        "likely_tampered": "likely_ai_edited",
        "suspicious": "suspicious_ai_edited",
    },
    "photo_of_photo": {
        "likely_tampered": "likely_photo_of_photo",
        "suspicious": "suspicious_photo_of_photo",
    },
}


def _workflow_label(workflow_id: str, label: str) -> str:
    return _LABEL_MAP.get(workflow_id, {}).get(label, label)


def model_inference_step(*, image_bytes: bytes, filename: str, content_type: str | None) -> dict:
    _ = filename, content_type

    signals = extract_signals(image_bytes=image_bytes)
    cfg_store = InMemoryConfigStore()

    model_scores: dict[str, dict] = {}
    model_decisions: dict[str, dict] = {}
    workflow_ids = ["ai_generated", "ai_edited", "photo_of_photo"]

    for workflow_id in workflow_ids:
        config = cfg_store.get(tenant_id="dev", workflow_id=workflow_id)
        _, rule_report = evaluate_rules(signals=signals, overrides=config.rule_overrides)
        model_result = infer_model(
            workflow_id=workflow_id,
            signals=signals,
            rule_report=rule_report,
            image_bytes=image_bytes,
        )
        if model_result is not None:
            model_scores[workflow_id] = model_result
        model_score = model_result.get("score") if model_result else None
        decision = score_and_decide(rule_report=rule_report, config=config, model_score=model_score)
        decision["workflow_id"] = workflow_id
        decision["config_version"] = cfg_store.version(tenant_id="dev", workflow_id=workflow_id)
        decision["workflow_label"] = _workflow_label(workflow_id, str(decision.get("label")))
        model_decisions[workflow_id] = decision

    details = {
        "model_scores": model_scores,
        "model_decisions": model_decisions,
        "workflow_ids": workflow_ids,
        "workflows_returned": sorted(model_scores.keys()),
        "model_count": len(model_scores),
    }
    ok = bool(model_scores)
    if not ok:
        details["warning"] = "No model artifacts loaded; inference skipped."

    return {
        "name": "model_inference",
        "ok": ok,
        "details": details,
    }
