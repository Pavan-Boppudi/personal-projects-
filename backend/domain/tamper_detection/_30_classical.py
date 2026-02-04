"""Classical forensic validators for edited-photo detection."""

from __future__ import annotations

import io
from typing import Any

import numpy as np
from PIL import Image, ImageChops, ImageFilter, ImageStat

from backend.domain.images._20_pil_decode import decode_image
from backend.domain.tamper_detection._00_config import TamperDetectionConfig


def run_classical_evidence(
    *,
    image_bytes: bytes,
    regions: list[dict] | None,
    signals: dict | None,
    config: TamperDetectionConfig,
) -> dict:
    decoded = decode_image(image_bytes=image_bytes)
    if decoded.image is None:
        return {
            "jpeg_grid_anomaly": _error_evidence("decode_failed"),
            "double_jpeg": _error_evidence("decode_failed"),
            "resampling": _error_evidence("decode_failed"),
            "copy_move": _error_evidence("decode_failed"),
        }

    format_hint = (decoded.format or "").upper()
    image = decoded.image.convert("RGB")
    safe_regions = _normalize_regions(regions=regions or [], image_size=image.size, max_regions=config.max_regions)

    return {
        "jpeg_grid_anomaly": _jpeg_grid_anomaly(image=image, format_hint=format_hint, regions=safe_regions, config=config),
        "double_jpeg": _double_jpeg_evidence(image=image, format_hint=format_hint, config=config),
        "resampling": _resample_evidence(image=image, regions=safe_regions, config=config),
        "copy_move": _copy_move_evidence(image=image, regions=safe_regions, signals=signals or {}, config=config),
    }


def _normalize_regions(*, regions: list[dict], image_size: tuple[int, int], max_regions: int) -> list[dict]:
    if not regions:
        return []
    w, h = image_size
    trimmed = regions[:max_regions]
    cleaned: list[dict] = []
    for region in trimmed:
        try:
            x = max(0, int(region.get("x", 0)))
            y = max(0, int(region.get("y", 0)))
            rw = max(1, int(region.get("w", 0)))
            rh = max(1, int(region.get("h", 0)))
        except Exception:  # noqa: BLE001
            continue
        x = min(x, w - 1)
        y = min(y, h - 1)
        rw = min(rw, w - x)
        rh = min(rh, h - y)
        cleaned.append({"x": x, "y": y, "w": rw, "h": rh})
    return cleaned


def _jpeg_grid_anomaly(*, image: Image.Image, format_hint: str, regions: list[dict], config: TamperDetectionConfig) -> dict:
    if format_hint != "JPEG":
        return _unavailable_evidence("not_jpeg")

    gray = image.convert("L")
    orig_w, orig_h = gray.size
    scale = _downscale(gray, config.max_side)
    gray = scale[0]
    scale_x, scale_y = scale[1], scale[2]

    arr = np.asarray(gray, dtype=np.float32)
    if arr.shape[0] < 32 or arr.shape[1] < 32:
        return _unavailable_evidence("image_too_small")

    global_offset, global_score = _best_grid_offset(arr)
    if global_offset is None:
        return _unavailable_evidence("grid_estimation_failed")

    best_improvement = 0.0
    best_region: dict | None = None
    for region in regions:
        rx, ry, rw, rh = _scale_region(region, scale_x, scale_y, arr.shape[1], arr.shape[0])
        if rw < 32 or rh < 32:
            continue
        roi = arr[ry : ry + rh, rx : rx + rw]
        best_offset, best_score = _best_grid_offset(roi)
        if best_offset is None or best_score is None:
            continue
        local_global_offset = ((global_offset[0] - rx) % 8, (global_offset[1] - ry) % 8)
        global_score_local = _grid_score(roi, *local_global_offset)
        if global_score_local is None:
            continue
        improvement = (best_score - global_score_local) / max(best_score, 1e-6)
        if improvement > best_improvement:
            best_improvement = improvement
            best_region = {
                "x": region["x"],
                "y": region["y"],
                "w": region["w"],
                "h": region["h"],
                "best_offset": best_offset,
                "global_offset": global_offset,
                "best_score": round(float(best_score), 4),
                "global_score": round(float(global_score_local), 4),
            }

    score = float(max(0.0, min(1.0, best_improvement)))
    return {
        "status": "ok",
        "score": round(score, 4),
        "positive": score >= config.jpeg_grid_positive,
        "details": {
            "global_offset": global_offset,
            "global_score": round(float(global_score), 4) if global_score is not None else None,
            "best_region": best_region,
            "regions_tested": len(regions),
            "image_scale": {"scale_x": round(scale_x, 4), "scale_y": round(scale_y, 4)},
            "orig_size": {"w": orig_w, "h": orig_h},
        },
    }


def _double_jpeg_evidence(*, image: Image.Image, format_hint: str, config: TamperDetectionConfig) -> dict:
    if format_hint != "JPEG":
        return _unavailable_evidence("not_jpeg")

    if max(image.size) > config.max_side:
        image = image.copy()
        image.thumbnail((config.max_side, config.max_side), Image.BILINEAR)

    qualities = [95, 90, 85, 80, 75, 70, 65, 60, 55, 50]
    scores = []
    for quality in qualities:
        mean = _ela_mean(image, quality)
        if mean is None:
            continue
        scores.append((quality, mean))

    if len(scores) < 3:
        return _unavailable_evidence("insufficient_scores")

    scores_sorted = sorted(scores, key=lambda s: s[1])
    min_quality, min_score = scores_sorted[0]
    values = [s[1] for s in scores]
    median = float(np.median(values))
    strength = (median - min_score) / max(median, 1e-6)

    score = float(max(0.0, min(1.0, strength)))
    return {
        "status": "ok",
        "score": round(score, 4),
        "positive": score >= config.double_jpeg_positive,
        "details": {
            "min_quality": int(min_quality),
            "min_ela_mean": round(float(min_score), 4),
            "median_ela_mean": round(float(median), 4),
            "strength": round(float(strength), 4),
            "series": [
                {"quality": int(q), "ela_mean": round(float(m), 4)}
                for q, m in scores[:6]
            ],
        },
    }


def _resample_evidence(*, image: Image.Image, regions: list[dict], config: TamperDetectionConfig) -> dict:
    gray = image.convert("L")
    gray, scale_x, scale_y = _downscale(gray, config.max_side)
    arr = np.asarray(gray, dtype=np.float32)
    if arr.shape[0] < 32 or arr.shape[1] < 32:
        return _unavailable_evidence("image_too_small")

    global_score = _resample_periodicity(arr)

    region_scores: list[dict[str, Any]] = []
    max_region_score = 0.0
    for region in regions:
        rx, ry, rw, rh = _scale_region(region, scale_x, scale_y, arr.shape[1], arr.shape[0])
        if rw < 32 or rh < 32:
            continue
        roi = arr[ry : ry + rh, rx : rx + rw]
        score = _resample_periodicity(roi)
        if score is None:
            continue
        max_region_score = max(max_region_score, score)
        region_scores.append({
            "x": region["x"],
            "y": region["y"],
            "w": region["w"],
            "h": region["h"],
            "score": round(float(score), 4),
        })

    best_score = max(global_score or 0.0, max_region_score)
    return {
        "status": "ok",
        "score": round(float(best_score), 4),
        "positive": best_score >= config.resample_positive,
        "details": {
            "global_score": round(float(global_score), 4) if global_score is not None else None,
            "region_scores": region_scores,
        },
    }


def _copy_move_evidence(*, image: Image.Image, regions: list[dict], signals: dict, config: TamperDetectionConfig) -> dict:
    gray = image.convert("L")
    gray, _, _ = _downscale(gray, config.max_side)
    arr = np.asarray(gray, dtype=np.float32)

    if arr.shape[0] < 48 or arr.shape[1] < 48:
        return _unavailable_evidence("image_too_small")

    score, details = _block_match_copy_move(arr)
    if score is None:
        clone_ratio = _safe_float(signals.get("clone_duplicate_ratio"))
        if clone_ratio is None:
            return _unavailable_evidence("no_signal")
        score = min(1.0, clone_ratio / max(config.copy_move_positive, 1e-6))
        details = {"clone_duplicate_ratio": round(float(clone_ratio), 4)}

    return {
        "status": "ok",
        "score": round(float(score), 4),
        "positive": score >= config.copy_move_positive,
        "details": details,
    }


def _block_match_copy_move(arr: np.ndarray) -> tuple[float | None, dict[str, Any]]:
    h, w = arr.shape
    max_side = 256
    scale = min(1.0, max_side / max(h, w))
    if scale < 1.0:
        resized = Image.fromarray(arr.astype("uint8"))
        resized = resized.resize((int(w * scale), int(h * scale)), Image.BILINEAR)
        arr = np.asarray(resized, dtype=np.float32)
        h, w = arr.shape

    block = 16
    stride = 8
    if h < block * 2 or w < block * 2:
        return None, {}

    hashes: dict[tuple[int, ...], list[tuple[int, int]]] = {}
    for y in range(0, h - block + 1, stride):
        for x in range(0, w - block + 1, stride):
            patch = arr[y : y + block, x : x + block]
            small = Image.fromarray(patch.astype("uint8")).resize((4, 4), Image.BILINEAR)
            key = tuple(int(v // 16) for v in list(small.getdata()))
            hashes.setdefault(key, []).append((x, y))

    displacement_counts: dict[tuple[int, int], int] = {}
    pair_count = 0
    for coords in hashes.values():
        if len(coords) < 2:
            continue
        coords = coords[:10]
        for i in range(len(coords)):
            for j in range(i + 1, len(coords)):
                dx = coords[j][0] - coords[i][0]
                dy = coords[j][1] - coords[i][1]
                if abs(dx) + abs(dy) < 12:
                    continue
                key = (int(round(dx / 4.0)), int(round(dy / 4.0)))
                displacement_counts[key] = displacement_counts.get(key, 0) + 1
                pair_count += 1

    if not displacement_counts:
        return 0.0, {"pairs": pair_count, "bins": 0}

    best_key = max(displacement_counts, key=displacement_counts.get)
    best_count = displacement_counts[best_key]
    score = min(1.0, best_count / 20.0)
    return score, {"pairs": pair_count, "bins": len(displacement_counts), "best_bin": best_key, "best_count": best_count}


def _downscale(image: Image.Image, max_side: int) -> tuple[Image.Image, float, float]:
    w, h = image.size
    if max(w, h) <= max_side:
        return image, 1.0, 1.0
    scale = max_side / float(max(w, h))
    new_size = (max(1, int(w * scale)), max(1, int(h * scale)))
    resized = image.resize(new_size, Image.BILINEAR)
    return resized, new_size[0] / w, new_size[1] / h


def _scale_region(region: dict, scale_x: float, scale_y: float, max_w: int, max_h: int) -> tuple[int, int, int, int]:
    rx = int(region["x"] * scale_x)
    ry = int(region["y"] * scale_y)
    rw = int(region["w"] * scale_x)
    rh = int(region["h"] * scale_y)
    rx = max(0, min(rx, max_w - 1))
    ry = max(0, min(ry, max_h - 1))
    rw = max(1, min(rw, max_w - rx))
    rh = max(1, min(rh, max_h - ry))
    return rx, ry, rw, rh


def _best_grid_offset(arr: np.ndarray) -> tuple[tuple[int, int] | None, float | None]:
    best_score = None
    best_offset = None
    for oy in range(8):
        for ox in range(8):
            score = _grid_score(arr, ox, oy)
            if score is None:
                continue
            if best_score is None or score > best_score:
                best_score = score
                best_offset = (ox, oy)
    return best_offset, best_score


def _grid_score(arr: np.ndarray, ox: int, oy: int) -> float | None:
    h, w = arr.shape
    if w < 16 or h < 16:
        return None
    v_boundary = []
    v_inner = []
    for x in range(1, w):
        diffs = np.abs(arr[:, x] - arr[:, x - 1])
        if (x - ox) % 8 == 0:
            v_boundary.append(float(np.mean(diffs)))
        else:
            v_inner.append(float(np.mean(diffs)))
    h_boundary = []
    h_inner = []
    for y in range(1, h):
        diffs = np.abs(arr[y, :] - arr[y - 1, :])
        if (y - oy) % 8 == 0:
            h_boundary.append(float(np.mean(diffs)))
        else:
            h_inner.append(float(np.mean(diffs)))
    if not v_boundary or not v_inner or not h_boundary or not h_inner:
        return None
    boundary = (sum(v_boundary) / len(v_boundary) + sum(h_boundary) / len(h_boundary)) / 2.0
    inner = (sum(v_inner) / len(v_inner) + sum(h_inner) / len(h_inner)) / 2.0
    score = (boundary - inner) / 255.0
    if score < 0:
        score = 0.0
    return float(score)


def _ela_mean(image: Image.Image, quality: int) -> float | None:
    try:
        buffer = io.BytesIO()
        image.save(buffer, format="JPEG", quality=quality, subsampling=2)
        buffer.seek(0)
        recompressed = Image.open(buffer).convert("RGB")
        diff = ImageChops.difference(image, recompressed).convert("L")
        stat = ImageStat.Stat(diff)
        return float(stat.mean[0]) if stat.mean else None
    except Exception:  # noqa: BLE001
        return None


def _resample_periodicity(arr: np.ndarray) -> float | None:
    try:
        h, w = arr.shape
        if h < 32 or w < 32:
            return None
        # Simple edge map
        gray = Image.fromarray(arr.astype("uint8"))
        edges = gray.filter(ImageFilter.FIND_EDGES)
        data = np.asarray(edges, dtype=np.float32)
        row_means = data.mean(axis=1)
        col_means = data.mean(axis=0)
        row_score = _periodicity_score(row_means)
        col_score = _periodicity_score(col_means)
        if row_score is None and col_score is None:
            return None
        return float(max(row_score or 0.0, col_score or 0.0))
    except Exception:  # noqa: BLE001
        return None


def _periodicity_score(values: np.ndarray) -> float | None:
    n = len(values)
    if n < 32:
        return None
    mean = float(np.mean(values))
    var = float(np.mean((values - mean) ** 2))
    if var <= 1e-6:
        return 0.0
    best = 0.0
    max_lag = min(16, n // 2)
    for lag in range(2, max_lag + 1):
        cov = float(np.mean((values[:-lag] - mean) * (values[lag:] - mean)))
        corr = cov / var
        if corr > best:
            best = corr
    return float(best)


def _safe_float(value: Any) -> float | None:
    if value is None:
        return None
    try:
        return float(value)
    except Exception:  # noqa: BLE001
        return None


def _unavailable_evidence(reason: str) -> dict:
    return {"status": "unavailable", "score": None, "positive": False, "details": {"reason": reason}}


def _error_evidence(reason: str) -> dict:
    return {"status": "error", "score": None, "positive": False, "details": {"reason": reason}}
