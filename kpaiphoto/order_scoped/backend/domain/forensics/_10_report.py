"""Compose a detailed forensics report for UI + API consumers."""

from __future__ import annotations


def build_forensics_report(
    *,
    signals: dict,
    rules: dict,
    decision: dict,
    localization: dict | None,
    tamper_hints: dict | None,
    model_scores: dict | None,
) -> dict:
    triggered = rules.get("triggered_rules", []) if isinstance(rules, dict) else []
    coverage = rules.get("coverage", {}) if isinstance(rules, dict) else {}

    top_rules = []
    for hit in triggered:
        try:
            top_rules.append(
                {
                    "rule_id": hit.get("rule_id"),
                    "category": hit.get("category"),
                    "strength": float(hit.get("strength", 0.0)),
                    "notes": hit.get("notes"),
                }
            )
        except Exception:  # noqa: BLE001
            continue
    top_rules = sorted(top_rules, key=lambda r: r.get("strength", 0.0), reverse=True)[:12]

    anomaly_score = _anomaly_score(decision=decision, localization=localization)
    anomaly_regions = (localization or {}).get("regions") or []

    report = {
        "anomaly_score": anomaly_score,
        "anomaly_label": _anomaly_label(anomaly_score),
        "anomaly_regions": anomaly_regions,
        "decision": decision,
        "tamper_hints": tamper_hints,
        "model_scores": model_scores or {},
        "checks": {
            "quality_flags": coverage.get("quality_flags", []),
            "categories_triggered": coverage.get("categories_triggered", []),
            "categories_evaluated": coverage.get("categories_evaluated", []),
            "rules_triggered": [hit.get("rule_id") for hit in triggered],
            "top_rules": top_rules,
            "signal_snapshot": _signal_snapshot(signals),
            "localization_signals": (localization or {}).get("signals") if localization else None,
            "patch_analysis": (localization or {}).get("patch_analysis") if localization else None,
        },
    }
    return report


def _anomaly_score(*, decision: dict, localization: dict | None) -> float:
    base = _safe_float(decision.get("risk_score")) or 0.0
    loc_ratio = 0.0
    if localization and isinstance(localization, dict):
        loc_ratio = _safe_float((localization.get("signals") or {}).get("fusion_hotspot_ratio")) or 0.0
    loc_score = min(1.0, loc_ratio * 5.0)
    score = min(1.0, 0.7 * base + 0.3 * loc_score)
    return round(score, 4)


def _anomaly_label(score: float) -> str:
    if score >= 0.75:
        return "high"
    if score >= 0.45:
        return "medium"
    return "low"


def _signal_snapshot(signals: dict) -> dict:
    keys = [
        "width",
        "height",
        "container",
        "compression_ratio",
        "ela_mean",
        "ela_max",
        "noise_residual_std",
        "noise_residual_p95",
        "resample_periodicity",
        "jpeg_blockiness",
        "jpeg_quality_estimate",
        "edge_density",
        "sharpness",
        "contrast",
        "brightness",
        "cfa_residual_corr",
        "clone_duplicate_ratio",
        "exif_present",
        "exif_software",
        "png_text_has_ai_terms",
    ]
    return {key: signals.get(key) for key in keys}


def _safe_float(value: object) -> float | None:
    if value is None:
        return None
    try:
        return float(value)
    except Exception:  # noqa: BLE001
        return None
