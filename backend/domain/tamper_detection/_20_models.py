"""Optional pretrained localization model adapters (HTTP-based)."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

import httpx

from backend.domain.tamper_detection._00_config import TamperDetectionConfig


@dataclass(frozen=True)
class ModelResult:
    name: str
    status: str
    score: float | None
    heatmap_png_base64: str | None
    mask_png_base64: str | None
    reliability_png_base64: str | None
    error: str | None
    meta: dict[str, Any]


def run_model_detectors(*, image_bytes: bytes, config: TamperDetectionConfig) -> list[ModelResult]:
    results: list[ModelResult] = []
    for name, endpoint in (
        ("trufor", config.trufor_endpoint),
        ("mvss", config.mvss_endpoint),
        ("catnet", config.catnet_endpoint),
    ):
        if not endpoint:
            results.append(
                ModelResult(
                    name=name,
                    status="unavailable",
                    score=None,
                    heatmap_png_base64=None,
                    mask_png_base64=None,
                    reliability_png_base64=None,
                    error="endpoint_not_configured",
                    meta={},
                )
            )
            continue
        results.append(_call_http_detector(name=name, endpoint=endpoint, image_bytes=image_bytes, timeout=config.model_timeout_seconds))
    return results


def _call_http_detector(*, name: str, endpoint: str, image_bytes: bytes, timeout: float) -> ModelResult:
    try:
        resp = httpx.post(
            endpoint,
            files={"image": ("image.bin", image_bytes, "application/octet-stream")},
            timeout=timeout,
        )
    except Exception as exc:  # noqa: BLE001
        return ModelResult(
            name=name,
            status="error",
            score=None,
            heatmap_png_base64=None,
            mask_png_base64=None,
            reliability_png_base64=None,
            error=f"request_failed: {exc}",
            meta={},
        )

    if resp.status_code >= 400:
        return ModelResult(
            name=name,
            status="error",
            score=None,
            heatmap_png_base64=None,
            mask_png_base64=None,
            reliability_png_base64=None,
            error=f"http_{resp.status_code}",
            meta={"body": (resp.text or "")[:500]},
        )

    try:
        payload = resp.json()
    except Exception:  # noqa: BLE001
        return ModelResult(
            name=name,
            status="error",
            score=None,
            heatmap_png_base64=None,
            mask_png_base64=None,
            reliability_png_base64=None,
            error="invalid_json",
            meta={"body": (resp.text or "")[:500]},
        )

    score = _extract_score(payload)
    heatmap = _extract_payload_value(payload, {"heatmap_png_base64", "heatmap_base64", "heatmap"})
    mask = _extract_payload_value(payload, {"mask_png_base64", "mask_base64", "mask"})
    reliability = _extract_payload_value(payload, {"reliability_png_base64", "reliability_map", "reliability"})

    meta = {}
    if isinstance(payload, dict):
        meta = {k: v for k, v in payload.items() if k not in {"heatmap", "heatmap_base64", "heatmap_png_base64", "mask", "mask_base64", "mask_png_base64", "reliability", "reliability_map", "reliability_png_base64"}}

    return ModelResult(
        name=name,
        status="ok",
        score=score,
        heatmap_png_base64=heatmap,
        mask_png_base64=mask,
        reliability_png_base64=reliability,
        error=None,
        meta=meta,
    )


def _extract_score(payload: Any) -> float | None:
    if isinstance(payload, dict):
        for key in ("score", "tamper_score", "probability", "prob", "pred", "prediction"):
            if key in payload:
                return _to_float(payload.get(key))
        for key in ("result", "output"):
            nested = payload.get(key)
            if isinstance(nested, dict):
                for sub_key in ("score", "tamper_score", "probability", "prob"):
                    if sub_key in nested:
                        return _to_float(nested.get(sub_key))
    return None


def _extract_payload_value(payload: Any, keys: set[str]) -> str | None:
    if not isinstance(payload, dict):
        return None
    for key in keys:
        val = payload.get(key)
        if isinstance(val, str) and val:
            return val
    return None


def _to_float(value: Any) -> float | None:
    if value is None:
        return None
    try:
        return float(value)
    except Exception:  # noqa: BLE001
        return None
