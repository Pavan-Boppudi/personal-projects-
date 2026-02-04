"""Run tamper detection: models + classical validators + fusion."""

from __future__ import annotations

from typing import Any
import base64
import io

from PIL import Image

from backend.domain.tamper_detection._00_config import TamperDetectionConfig
from backend.domain.tamper_detection._10_tta import compute_tta_scores
from backend.domain.tamper_detection._20_models import run_model_detectors, ModelResult
from backend.domain.tamper_detection._30_classical import run_classical_evidence
from backend.domain.tamper_detection._40_decide import decide_tamper
from backend.domain.images._20_pil_decode import decode_image
from backend.domain.localization._00_localize import extract_regions_from_heatmap


def run_tamper_detection(
    *,
    image_bytes: bytes,
    signals: dict | None,
    localization: dict | None,
    config: TamperDetectionConfig | None = None,
) -> dict:
    try:
        cfg = config or TamperDetectionConfig.from_env()
        if not cfg.enabled:
            return {"status": "disabled", "label": "unknown", "confidence": 0.0, "reason": "disabled"}

        model_results = run_model_detectors(image_bytes=image_bytes, config=cfg)
        regions_for_evidence, regions_source = _regions_for_evidence(
            image_bytes=image_bytes, localization=localization, model_results=model_results
        )
        classical = run_classical_evidence(
            image_bytes=image_bytes,
            regions=regions_for_evidence,
            signals=signals,
            config=cfg,
        )

        tta_result = None
        if cfg.tta_enabled and _models_configured(cfg):
            cached_score = _best_model_score(model_results)
            used_original = False

            def _scorer(bytes_blob: bytes) -> float | None:
                nonlocal used_original
                if not used_original:
                    used_original = True
                    return cached_score
                variant_results = run_model_detectors(image_bytes=bytes_blob, config=cfg)
                return _best_model_score(variant_results)

            tta_result = compute_tta_scores(image_bytes=image_bytes, config=cfg, scorer=_scorer)

        decision = decide_tamper(
            localization=localization,
            model_results=model_results,
            classical=classical,
            tta_result=tta_result,
            config=cfg,
        )

        tamper_map = _select_heatmap(localization=localization, model_results=model_results)

        return {
            "status": "ok",
            "label": decision.get("label"),
            "confidence": decision.get("confidence"),
            "reason": decision.get("reason"),
            "model_score": decision.get("model_score"),
            "model_score_source": decision.get("model_score_source"),
            "evidence": {
                **classical,
                "model_scores": _model_scores(model_results),
            },
            "tamper_map": tamper_map,
            "regions": regions_for_evidence,
            "tta": tta_result,
            "decision_meta": {
                "evidence_flags": decision.get("evidence_flags"),
                "evidence_count": decision.get("evidence_count"),
                "localization": decision.get("localization"),
                "regions_source": regions_source,
            },
        }
    except Exception as exc:  # noqa: BLE001
        return {
            "status": "error",
            "label": "unknown",
            "confidence": 0.0,
            "reason": f"tamper_detection_error: {exc}",
        }


def _models_configured(cfg: TamperDetectionConfig) -> bool:
    return bool(cfg.trufor_endpoint or cfg.mvss_endpoint or cfg.catnet_endpoint)


def _best_model_score(results: list[ModelResult]) -> float | None:
    best = None
    for result in results:
        if result.score is None:
            continue
        if best is None or result.score > best:
            best = float(result.score)
    return best


def _model_scores(results: list[ModelResult]) -> list[dict[str, Any]]:
    out = []
    for result in results:
        out.append(
            {
                "name": result.name,
                "status": result.status,
                "score": result.score,
                "error": result.error,
                "meta": result.meta,
            }
        )
    return out


def _select_heatmap(*, localization: dict | None, model_results: list[ModelResult]) -> dict | None:
    best_result = None
    for result in model_results:
        if result.heatmap_png_base64 is None:
            continue
        if best_result is None or (result.score or 0.0) > (best_result.score or 0.0):
            best_result = result

    if best_result is not None:
        return {
            "source": best_result.name,
            "heatmap_png_base64": best_result.heatmap_png_base64,
            "mask_png_base64": best_result.mask_png_base64,
            "reliability_png_base64": best_result.reliability_png_base64,
            "meta": best_result.meta,
        }

    if localization and isinstance(localization, dict):
        return {
            "source": "heuristic",
            "heatmap_png_base64": localization.get("heatmap_png_base64"),
            "mask_png_base64": localization.get("mask_png_base64"),
            "analysis_width": localization.get("analysis_width"),
            "analysis_height": localization.get("analysis_height"),
        }

    return None


def _regions_for_evidence(
    *, image_bytes: bytes, localization: dict | None, model_results: list[ModelResult]
) -> tuple[list[dict], str]:
    model_regions = _regions_from_model_heatmap(image_bytes=image_bytes, model_results=model_results)
    if model_regions:
        return model_regions, "model_heatmap"
    return (localization or {}).get("regions") if localization else [], "heuristic"


def _regions_from_model_heatmap(*, image_bytes: bytes, model_results: list[ModelResult]) -> list[dict]:
    best_result = None
    for result in model_results:
        if result.heatmap_png_base64 is None:
            continue
        if best_result is None or (result.score or 0.0) > (best_result.score or 0.0):
            best_result = result
    if best_result is None:
        return []

    decoded = decode_image(image_bytes=image_bytes)
    if decoded.image is None or decoded.size is None:
        return []

    try:
        raw = base64.b64decode(best_result.heatmap_png_base64)
        heatmap = Image.open(io.BytesIO(raw))
    except Exception:  # noqa: BLE001
        return []

    return extract_regions_from_heatmap(heatmap=heatmap, image_size=decoded.size)
