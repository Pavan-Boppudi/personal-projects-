"""Decision logic for tamper/edited-photo detection."""

from __future__ import annotations

from typing import Any

from backend.domain.tamper_detection._00_config import TamperDetectionConfig
from backend.domain.tamper_detection._20_models import ModelResult


def decide_tamper(
    *,
    localization: dict | None,
    model_results: list[ModelResult],
    classical: dict,
    tta_result: dict | None,
    config: TamperDetectionConfig,
) -> dict:
    evidence_flags = _extract_evidence_flags(classical)

    model_score, model_source = _best_model_score(model_results=model_results, tta_result=tta_result)
    model_positive = model_score is not None and model_score >= config.model_score_strong
    model_low = model_score is not None and model_score <= config.model_score_low

    localization_strong, localization_details = _localization_strength(localization=localization, config=config)
    if model_positive:
        localization_strong = True

    global_processing_likely = localization_details.get("global_processing_likely", False)
    if global_processing_likely and not model_positive:
        # Suppress global-processing indicators to reduce false positives on real images.
        evidence_flags["double_jpeg"] = False
        evidence_flags["resampling"] = False

    evidence_count = sum(1 for flag in evidence_flags.values() if flag)

    label = "unknown"
    reason = "insufficient_evidence"

    if (
        localization_strong
        and evidence_count >= config.evidence_min_high
        and (not global_processing_likely or model_positive)
    ):
        label = "tamper_high"
        reason = "multi_signal_agreement"
    elif (
        localization_strong
        and evidence_count >= config.evidence_min_medium
        and (not global_processing_likely or model_positive)
    ):
        label = "tamper_medium"
        reason = "localization_plus_evidence"
    elif evidence_count >= config.evidence_min_high:
        label = "tamper_medium"
        reason = "classical_signals_agree"
    elif model_positive and evidence_count >= 1:
        label = "tamper_medium"
        reason = "model_plus_single_signal"
    elif model_low and evidence_count == 0 and not localization_strong:
        label = "clean_likely"
        reason = "model_low_no_signals"

    if global_processing_likely and evidence_count == 0 and label != "clean_likely":
        label = "unknown"
        reason = "global_processing_likely"

    if tta_result and tta_result.get("stable") is False:
        if label in {"tamper_high", "tamper_medium"} and evidence_count < config.evidence_min_high:
            label = "unknown"
            reason = "unstable_tta"

    confidence = _confidence_for(label)

    return {
        "label": label,
        "confidence": confidence,
        "reason": reason,
        "model_score": model_score,
        "model_score_source": model_source,
        "evidence_flags": evidence_flags,
        "evidence_count": evidence_count,
        "localization": localization_details,
    }


def _best_model_score(*, model_results: list[ModelResult], tta_result: dict | None) -> tuple[float | None, str | None]:
    if tta_result and tta_result.get("median") is not None:
        return float(tta_result["median"]), "tta_median"

    best = None
    source = None
    for result in model_results:
        if result.score is None:
            continue
        if best is None or result.score > best:
            best = float(result.score)
            source = result.name
    return best, source


def _extract_evidence_flags(classical: dict) -> dict[str, bool]:
    flags: dict[str, bool] = {}
    for key in ("jpeg_grid_anomaly", "double_jpeg", "resampling", "copy_move"):
        entry = classical.get(key) if isinstance(classical, dict) else None
        positive = False
        if isinstance(entry, dict):
            positive = bool(entry.get("positive"))
        flags[key] = positive
    return flags


def _localization_strength(*, localization: dict | None, config: TamperDetectionConfig) -> tuple[bool, dict[str, Any]]:
    if not localization or not isinstance(localization, dict):
        return False, {"localization_strong": False}

    signals = localization.get("signals") or {}
    hotspot_ratio = _safe_float(signals.get("fusion_hotspot_ratio")) or 0.0
    regions = localization.get("regions") or []
    top_score = 0.0
    top_area_ratio = 0.0
    if regions:
        try:
            top_score = float(regions[0].get("score") or 0.0)
            top_area_ratio = float(regions[0].get("area_ratio") or 0.0)
        except Exception:  # noqa: BLE001
            pass
    strong = hotspot_ratio >= config.localization_hotspot_strong or top_score >= config.region_score_strong
    global_processing = top_area_ratio >= config.global_processing_area_ratio or hotspot_ratio >= 0.18
    return strong, {
        "localization_strong": strong,
        "hotspot_ratio": round(float(hotspot_ratio), 4),
        "top_region_score": round(float(top_score), 4),
        "top_region_area_ratio": round(float(top_area_ratio), 4),
        "global_processing_likely": bool(global_processing),
    }


def _confidence_for(label: str) -> float:
    if label == "tamper_high":
        return 0.9
    if label == "tamper_medium":
        return 0.7
    if label == "clean_likely":
        return 0.75
    return 0.35


def _safe_float(value: Any) -> float | None:
    if value is None:
        return None
    try:
        return float(value)
    except Exception:  # noqa: BLE001
        return None
