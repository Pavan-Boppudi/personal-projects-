"""Run the end-to-end analysis pipeline deterministically."""

from __future__ import annotations

import logging
import time

from backend.domain.ai_detection._00_config import AiDetectionConfig
from backend.domain.ai_detection._10_c2pa import inspect_c2pa
from backend.domain.ai_detection._20_tta import compute_tta_scores
from backend.domain.ai_detection._30_decide import decide_ai_generated
from backend.domain.config._00_models import WorkflowConfig
from backend.api.core._15_metrics import observe_analysis_stage, observe_analysis_total
from backend.domain.forensics._00_hints import infer_tamper_hints
from backend.domain.forensics._10_report import build_forensics_report
from backend.domain.localization._00_localize import localize_suspects
from backend.domain.tamper_detection._50_run import run_tamper_detection
from backend.domain.models._20_infer import infer_all_models, infer_model
from backend.domain.rules_engine._00_engine import evaluate_rules
from backend.domain.scoring._00_decision import score_and_decide
from backend.domain.signals._00_extract import SIGNAL_SCHEMA_VERSION, extract_signals


MODEL_VERSION = "not_enabled"

logger = logging.getLogger(__name__)

def run_analysis_pipeline(
    *,
    image_bytes: bytes,
    config_version: str,
    config: WorkflowConfig,
    workflow_id: str,
    filename: str | None = None,
    ai_detection_config: AiDetectionConfig | None = None,
) -> dict:
    timings_ms: dict[str, float] = {}
    ai_cfg = ai_detection_config or AiDetectionConfig.from_env()

    def _time_stage(name: str, fn):
        start = time.perf_counter()
        out = fn()
        duration = (time.perf_counter() - start) * 1000
        timings_ms[name] = round(duration, 2)
        observe_analysis_stage(stage=name, duration_seconds=duration / 1000)
        logger.info("analysis_stage_complete", extra={"stage": name, "duration_ms": round(duration, 2)})
        return out

    total_start = time.perf_counter()

    signals = _time_stage("signals", lambda: extract_signals(image_bytes=image_bytes))
    provenance = _time_stage(
        "provenance",
        lambda: inspect_c2pa(image_bytes=image_bytes, filename=filename, config=ai_cfg),
    )
    rule_library_version, rule_report = _time_stage(
        "rules", lambda: evaluate_rules(signals=signals, overrides=config.rule_overrides)
    )
    model_result = _time_stage(
        "model_primary",
        lambda: infer_model(workflow_id=workflow_id, signals=signals, rule_report=rule_report, image_bytes=image_bytes),
    )
    model_scores = _time_stage(
        "model_all", lambda: infer_all_models(signals=signals, rule_report=rule_report, image_bytes=image_bytes)
    )
    model_score = model_result.get("score") if model_result else None
    decision = _time_stage(
        "decision", lambda: score_and_decide(rule_report=rule_report, config=config, model_score=model_score)
    )
    tta_result = None
    ai_detection = None
    if workflow_id == "ai_generated":
        if ai_cfg.tta_enabled:
            tta_result = _time_stage(
                "ai_tta",
                lambda: compute_tta_scores(
                    image_bytes=image_bytes,
                    config=ai_cfg,
                    scorer=lambda b: _score_variant(
                        workflow_id=workflow_id,
                        image_bytes=b,
                        overrides=config.rule_overrides,
                    ),
                ),
            )
        ai_detection = _time_stage(
            "ai_detection",
            lambda: decide_ai_generated(
                provenance=provenance,
                model_score=model_score,
                tta_result=tta_result,
                config=ai_cfg,
            ),
        )
    localization = _time_stage("localization", lambda: localize_suspects(image_bytes=image_bytes))
    tamper_detection = _time_stage(
        "tamper_detection",
        lambda: run_tamper_detection(image_bytes=image_bytes, signals=signals, localization=localization),
    )
    hints = _time_stage(
        "tamper_hints", lambda: infer_tamper_hints(signals=signals, rule_report=rule_report, localization=localization)
    )
    forensics_report = _time_stage(
        "forensics_report",
        lambda: build_forensics_report(
            signals=signals,
            rules=rule_report,
            decision=decision,
            localization=localization,
            tamper_hints=hints,
            tamper_detection=tamper_detection,
            model_scores=model_scores,
            provenance=provenance,
            ai_detection=ai_detection,
        ),
    )

    total_ms = (time.perf_counter() - total_start) * 1000
    timings_ms["total"] = round(total_ms, 2)
    observe_analysis_total(duration_seconds=total_ms / 1000)

    return {
        "rule_library_version": rule_library_version,
        "config_version": config_version,
        "model_version": model_result.get("model_version") if model_result else MODEL_VERSION,
        "signal_schema_version": SIGNAL_SCHEMA_VERSION,
        "signals": signals,
        "rules": rule_report,
        "model": model_result,
        "model_scores": model_scores,
        "decision": decision,
        "ai_detection": ai_detection,
        "provenance": provenance,
        "localization": localization,
        "tamper_detection": tamper_detection,
        "tamper_hints": hints,
        "forensics_report": forensics_report,
        "timings_ms": timings_ms,
    }


def _score_variant(
    *,
    workflow_id: str,
    image_bytes: bytes,
    overrides: dict[str, dict[str, float | bool]],
) -> float | None:
    signals = extract_signals(image_bytes=image_bytes)
    _, rule_report = evaluate_rules(signals=signals, overrides=overrides)
    result = infer_model(
        workflow_id=workflow_id,
        signals=signals,
        rule_report=rule_report,
        image_bytes=image_bytes,
    )
    if result is None:
        return None
    score = result.get("score")
    if score is None:
        return None
    try:
        return float(score)
    except Exception:  # noqa: BLE001
        return None
