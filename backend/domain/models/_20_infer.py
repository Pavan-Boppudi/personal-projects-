"""Model inference for workflow-specific detectors."""

from __future__ import annotations

import hashlib
import io
import json
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

import joblib
import numpy as np
import onnxruntime as ort
from PIL import Image

from backend.domain.images._20_pil_decode import decode_image
from backend.domain.rules.shared import aspect_ratio, avg_entropy, entropy_range, pixels_from


@dataclass(frozen=True)
class ModelBundle:
    model: object
    feature_names: list[str]
    model_version: str


_ARTIFACTS = {
    "ai_generated": "ai_generated.joblib",
    "ai_edited": "ai_edited.joblib",
    "photo_of_photo": "photo_of_photo.joblib",
}

_ONNX_DIR = Path(__file__).resolve().parent / "artifacts" / "onnx"


def infer_model(*, workflow_id: str, signals: dict, rule_report: dict, image_bytes: bytes | None = None) -> dict | None:
    onnx_result = _infer_onnx(workflow_id=workflow_id, image_bytes=image_bytes)
    if onnx_result is not None:
        return onnx_result

    bundle = _load_bundle(workflow_id)
    if bundle is None:
        return None
    features = _build_features(signals=signals, rule_report=rule_report, feature_names=bundle.feature_names)
    if features is None:
        return None
    model = bundle.model
    if not hasattr(model, "predict_proba"):
        return None
    try:
        proba = model.predict_proba([features])[0]
    except Exception:  # noqa: BLE001
        return None
    score = float(proba[1]) if len(proba) > 1 else float(proba[0])
    return {
        "model_version": bundle.model_version,
        "score": round(score, 6),
        "feature_count": len(bundle.feature_names),
    }


def infer_all_models(*, signals: dict, rule_report: dict, image_bytes: bytes | None = None) -> dict:
    scores: dict[str, dict] = {}
    for workflow_id in _ARTIFACTS:
        onnx_result = _infer_onnx(workflow_id=workflow_id, image_bytes=image_bytes)
        if onnx_result is not None:
            scores[workflow_id] = onnx_result
            continue
        bundle = _load_bundle(workflow_id)
        if bundle is None:
            continue
        features = _build_features(signals=signals, rule_report=rule_report, feature_names=bundle.feature_names)
        if features is None:
            continue
        model = bundle.model
        if not hasattr(model, "predict_proba"):
            continue
        proba = model.predict_proba([features])[0]
        score = float(proba[1]) if len(proba) > 1 else float(proba[0])
        scores[workflow_id] = {
            "model_version": bundle.model_version,
            "score": round(score, 6),
            "feature_count": len(bundle.feature_names),
        }
    return scores


@lru_cache(maxsize=8)
def _load_bundle(workflow_id: str) -> ModelBundle | None:
    artifact = _ARTIFACTS.get(workflow_id)
    if not artifact:
        return None
    base = Path(__file__).resolve().parent / "artifacts"
    path = base / artifact
    if not path.exists():
        return None
    blob = path.read_bytes()
    data = joblib.load(io.BytesIO(blob))
    model = data.get("model")
    feature_names = data.get("feature_names")
    if model is None or not isinstance(feature_names, list):
        return None
    version = f"{path.stem}:{hashlib.sha256(blob).hexdigest()[:10]}"
    return ModelBundle(model=model, feature_names=feature_names, model_version=version)


def _build_features(*, signals: dict, rule_report: dict, feature_names: list[str]) -> list[float] | None:
    width = _as_float(signals.get("width"))
    height = _as_float(signals.get("height"))
    pixels = _as_float(pixels_from(signals))
    aspect = _as_float(aspect_ratio(signals))

    mean_rgb = signals.get("mean_rgb") or [None, None, None]
    std_rgb = signals.get("std_rgb") or [None, None, None]

    container = (signals.get("container") or "unknown").lower()
    container_flags = {
        "container_jpeg": 1.0 if container == "jpeg" else 0.0,
        "container_png": 1.0 if container == "png" else 0.0,
        "container_webp": 1.0 if container == "webp" else 0.0,
        "container_gif": 1.0 if container == "gif" else 0.0,
        "container_bmp": 1.0 if container == "bmp" else 0.0,
        "container_tiff": 1.0 if container in {"tif", "tiff"} else 0.0,
        "container_other": 1.0 if container not in {"jpeg", "png", "webp", "gif", "bmp", "tif", "tiff"} else 0.0,
    }

    ela_mean = _as_float(signals.get("ela_mean"))
    ela_max = _as_float(signals.get("ela_max"))
    ela_ratio = None
    if ela_mean is not None and ela_mean > 0 and ela_max is not None:
        ela_ratio = float(ela_max / max(ela_mean, 1e-6))

    rule_stats = _rule_features(rule_report)

    base_features = {
        "width": width,
        "height": height,
        "pixels": pixels,
        "aspect_ratio": aspect,
        "compression_ratio": _as_float(signals.get("compression_ratio")),
        "mean_r": _as_float(_safe_idx(mean_rgb, 0)),
        "mean_g": _as_float(_safe_idx(mean_rgb, 1)),
        "mean_b": _as_float(_safe_idx(mean_rgb, 2)),
        "std_r": _as_float(_safe_idx(std_rgb, 0)),
        "std_g": _as_float(_safe_idx(std_rgb, 1)),
        "std_b": _as_float(_safe_idx(std_rgb, 2)),
        "brightness": _as_float(signals.get("brightness")),
        "contrast": _as_float(signals.get("contrast")),
        "sharpness": _as_float(signals.get("sharpness")),
        "edge_density": _as_float(signals.get("edge_density")),
        "avg_entropy": _as_float(avg_entropy(signals)),
        "entropy_range": _as_float(entropy_range(signals)),
        "ela_mean": ela_mean,
        "ela_max": ela_max,
        "ela_ratio": ela_ratio,
        "noise_residual_mean": _as_float(signals.get("noise_residual_mean")),
        "noise_residual_std": _as_float(signals.get("noise_residual_std")),
        "noise_residual_p95": _as_float(signals.get("noise_residual_p95")),
        "resample_periodicity": _as_float(signals.get("resample_periodicity")),
        "moire_score": _as_float(signals.get("moire_score")),
        "banding_score": _as_float(signals.get("banding_score")),
        "halftone_score": _as_float(signals.get("halftone_score")),
        "cfa_residual_corr": _as_float(signals.get("cfa_residual_corr")),
        "block_var_ratio": _as_float(signals.get("block_var_ratio")),
        "block_var_std": _as_float(signals.get("block_var_std")),
        "jpeg_quality_estimate": _as_float(signals.get("jpeg_quality_estimate")),
        "jpeg_blockiness": _as_float(signals.get("jpeg_blockiness")),
        "jpeg_qtable_ratio_mean": _as_float(signals.get("jpeg_qtable_ratio_mean")),
        "jpeg_qtable_ratio_std": _as_float(signals.get("jpeg_qtable_ratio_std")),
        "exif_present": 1.0 if signals.get("exif_present") else 0.0,
        "png_text_has_ai_terms": 1.0 if signals.get("png_text_has_ai_terms") else 0.0,
        **container_flags,
        **rule_stats,
    }

    values: list[float] = []
    for name in feature_names:
        val = base_features.get(name)
        values.append(_as_float(val) or 0.0)
    return values


def _rule_features(rule_report: dict) -> dict:
    triggered = rule_report.get("triggered_rules", []) if isinstance(rule_report, dict) else []
    strengths = [float(r.get("strength", 0.0)) for r in triggered if isinstance(r, dict)]
    categories = [str(r.get("category")) for r in triggered if isinstance(r, dict) and r.get("category")]
    cat_set = {c for c in categories}
    out = {
        "rule_trigger_count": float(len(triggered)),
        "rule_strength_sum": float(sum(strengths)) if strengths else 0.0,
        "rule_strength_max": float(max(strengths)) if strengths else 0.0,
    }
    for cat in (
        "metadata",
        "compression",
        "noise_texture",
        "resampling_geometry",
        "color_illumination",
        "edges_blending",
        "quality",
        "laundering",
        "copy_move",
        "provenance",
        "replay",
        "domain_specific",
        "ml",
    ):
        out[f"rule_cat_{cat}"] = 1.0 if cat in cat_set else 0.0
    return out


def _safe_idx(values: list[object] | None, idx: int) -> object | None:
    if not values or idx >= len(values):
        return None
    return values[idx]


def _as_float(value: object) -> float | None:
    if value is None:
        return None
    try:
        return float(value)
    except Exception:  # noqa: BLE001
        return None


@lru_cache(maxsize=8)
def _load_onnx_session(workflow_id: str) -> tuple[ort.InferenceSession, dict] | None:
    onnx_path = _ONNX_DIR / f"{workflow_id}.onnx"
    meta_path = _ONNX_DIR / f"{workflow_id}_meta.json"
    if not onnx_path.exists():
        return None
    meta = {"image_size": 224, "mean": [0.485, 0.456, 0.406], "std": [0.229, 0.224, 0.225]}
    if meta_path.exists():
        try:
            meta.update(json.loads(meta_path.read_text()))
        except Exception:  # noqa: BLE001
            pass
    session = ort.InferenceSession(str(onnx_path), providers=["CPUExecutionProvider"])
    return session, meta


def _infer_onnx(*, workflow_id: str, image_bytes: bytes | None) -> dict | None:
    if image_bytes is None:
        return None
    loaded = _load_onnx_session(workflow_id)
    if loaded is None:
        return None
    session, meta = loaded
    decoded = decode_image(image_bytes=image_bytes)
    if decoded.image is None:
        return None
    image = decoded.image.convert("RGB")
    input_tensor = _preprocess_image(image, meta)
    input_name = session.get_inputs()[0].name
    outputs = session.run(None, {input_name: input_tensor})
    if not outputs:
        return None
    logits = outputs[0]
    score = float(_sigmoid(logits)[0])
    return {
        "model_version": f"onnx:{workflow_id}:{_onnx_path_hash(workflow_id)}",
        "score": round(score, 6),
        "feature_count": int(np.prod(input_tensor.shape[1:])),
    }


def _preprocess_image(image: Image.Image, meta: dict) -> np.ndarray:
    size = int(meta.get("image_size", 224))
    mean = np.array(meta.get("mean", [0.485, 0.456, 0.406]), dtype="float32")
    std = np.array(meta.get("std", [0.229, 0.224, 0.225]), dtype="float32")
    img = image.resize((size, size), Image.BILINEAR)
    arr = np.asarray(img).astype("float32") / 255.0
    arr = (arr - mean) / std
    arr = np.transpose(arr, (2, 0, 1))
    return arr[None, :, :, :]


def _sigmoid(x: np.ndarray) -> np.ndarray:
    return 1.0 / (1.0 + np.exp(-x))


@lru_cache(maxsize=8)
def _onnx_path_hash(workflow_id: str) -> str:
    path = _ONNX_DIR / f"{workflow_id}.onnx"
    if not path.exists():
        return "missing"
    data = path.read_bytes()
    return hashlib.sha256(data).hexdigest()[:10]
