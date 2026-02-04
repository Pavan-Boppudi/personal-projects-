"""Pixel-level edited-region localization (rules-first, deterministic)."""

from __future__ import annotations

import base64
import io
import math
from dataclasses import dataclass
from typing import Iterable

from PIL import Image, ImageChops, ImageFilter, ImageStat, ImageOps

from backend.domain.images._20_pil_decode import decode_image


_MAX_SIDE = 512
_MIN_DIM = 96
_HOTSPOT_PCT = 0.97
_MIN_REGION_AREA_RATIO = 0.002
_MAX_REGIONS = 5
_PATCH_SIZE = 32
_PATCH_STRIDE = 16
_PATCH_MAX = 4096


@dataclass(frozen=True)
class LocalizationResult:
    ok: bool
    reason: str | None
    image_width: int | None
    image_height: int | None
    analysis_width: int | None
    analysis_height: int | None
    heatmap_png_base64: str | None
    mask_png_base64: str | None
    heatmap_color_png_base64: str | None
    mask_color_png_base64: str | None
    regions: list[dict]
    signals: dict
    patch_analysis: dict | None


def localize_suspects(*, image_bytes: bytes) -> dict:
    decoded = decode_image(image_bytes=image_bytes)
    if decoded.image is None:
        return LocalizationResult(
            ok=False,
            reason=f"decode_failed: {decoded.error or 'unknown'}",
            image_width=None,
            image_height=None,
            analysis_width=None,
            analysis_height=None,
            heatmap_png_base64=None,
            mask_png_base64=None,
            heatmap_color_png_base64=None,
            mask_color_png_base64=None,
            regions=[],
            signals={},
            patch_analysis=None,
        ).__dict__

    img = decoded.image.convert("RGB")
    orig_w, orig_h = img.size
    if min(orig_w, orig_h) < _MIN_DIM:
        return LocalizationResult(
            ok=False,
            reason="image_too_small",
            image_width=orig_w,
            image_height=orig_h,
            analysis_width=None,
            analysis_height=None,
            heatmap_png_base64=None,
            mask_png_base64=None,
            heatmap_color_png_base64=None,
            mask_color_png_base64=None,
            regions=[],
            signals={},
            patch_analysis=None,
        ).__dict__

    analysis = img.copy()
    if max(analysis.size) > _MAX_SIDE:
        analysis.thumbnail((_MAX_SIDE, _MAX_SIDE), Image.BILINEAR)
    a_w, a_h = analysis.size
    scale_x = orig_w / a_w
    scale_y = orig_h / a_h

    patch_map, patch_analysis = _patch_anomaly_map(analysis)
    maps = {
        "ela": _ela_map(analysis),
        "noise": _noise_map(analysis),
        "edge": _edge_map(analysis),
        "saturation": _saturation_anomaly_map(analysis),
    }
    if patch_map is not None:
        maps["patch_anomaly"] = patch_map
    normalized = {name: _normalize_map(img_map) for name, img_map in maps.items()}
    fused = _fuse_maps(normalized.values())

    threshold = _percentile_from_hist(fused.histogram(), _HOTSPOT_PCT)
    if threshold is None:
        threshold = 200
    threshold = max(180, int(threshold))

    mask = fused.point(lambda v: 255 if v >= threshold else 0)
    mask = mask.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.MinFilter(3))

    regions = _extract_regions(mask=mask, fused=fused, scale_x=scale_x, scale_y=scale_y)

    signals = {
        "ela_hotspot_ratio": _hotspot_ratio(normalized.get("ela")),
        "noise_hotspot_ratio": _hotspot_ratio(normalized.get("noise")),
        "edge_hotspot_ratio": _hotspot_ratio(normalized.get("edge")),
        "saturation_hotspot_ratio": _hotspot_ratio(normalized.get("saturation")),
        "patch_anomaly_hotspot_ratio": _hotspot_ratio(normalized.get("patch_anomaly")),
        "fusion_hotspot_ratio": _hotspot_ratio(fused),
        "fusion_threshold": float(threshold),
    }

    return LocalizationResult(
        ok=True,
        reason=None if regions else "no_hotspots_detected",
        image_width=orig_w,
        image_height=orig_h,
        analysis_width=a_w,
        analysis_height=a_h,
        heatmap_png_base64=_encode_png_base64(fused),
        mask_png_base64=_encode_png_base64(mask),
        heatmap_color_png_base64=_encode_png_base64(_colorize_heatmap(fused)),
        mask_color_png_base64=_encode_png_base64(_colorize_mask(mask)),
        regions=regions,
        signals=signals,
        patch_analysis=patch_analysis,
    ).__dict__


def _ela_map(image: Image.Image) -> Image.Image:
    buf = io.BytesIO()
    try:
        image.save(buf, format="JPEG", quality=90, optimize=True)
    except Exception:  # noqa: BLE001
        image.save(buf, format="JPEG", quality=90)
    buf.seek(0)
    resaved = Image.open(buf).convert("RGB")
    diff = ImageChops.difference(image, resaved).convert("L")
    return diff.point(lambda v: min(255, int(v * 8)))


def _noise_map(image: Image.Image) -> Image.Image:
    gray = image.convert("L")
    base = gray.filter(ImageFilter.MedianFilter(size=3))
    residual = ImageChops.difference(gray, base)
    return residual.point(lambda v: min(255, int(v * 6)))


def _edge_map(image: Image.Image) -> Image.Image:
    gray = image.convert("L")
    edges = gray.filter(ImageFilter.FIND_EDGES)
    return edges.point(lambda v: min(255, int(v * 3)))


def _saturation_anomaly_map(image: Image.Image) -> Image.Image:
    hsv = image.convert("HSV")
    s = hsv.split()[1]
    stat = ImageStat.Stat(s)
    mean = float(stat.mean[0]) if stat.mean else 0.0
    std = float(stat.stddev[0]) if stat.stddev else 1.0
    std = std if std > 1e-3 else 1.0
    scale = 3.0 / std

    def _map(v: int) -> int:
        return min(255, int(abs(v - mean) * scale * 32))

    return s.point(_map)


def _patch_anomaly_map(image: Image.Image) -> tuple[Image.Image | None, dict | None]:
    try:
        import numpy as np  # type: ignore
    except Exception:  # noqa: BLE001
        return None, {"ok": False, "reason": "numpy_unavailable"}

    arr = np.asarray(image).astype("float32")
    if arr.ndim != 3 or arr.shape[2] < 3:
        return None, {"ok": False, "reason": "invalid_image_shape"}

    h, w, _ = arr.shape
    if h < _PATCH_SIZE or w < _PATCH_SIZE:
        return None, {"ok": False, "reason": "image_too_small_for_patches"}

    r = arr[:, :, 0]
    g = arr[:, :, 1]
    b = arr[:, :, 2]
    gray = 0.299 * r + 0.587 * g + 0.114 * b

    maxc = np.max(arr, axis=2)
    minc = np.min(arr, axis=2)
    sat = (maxc - minc) / (maxc + 1e-6)

    blur = _box_blur(gray)
    residual = gray - blur

    dx = np.abs(gray[:, 1:] - gray[:, :-1])
    dy = np.abs(gray[1:, :] - gray[:-1, :])
    grad = np.zeros_like(gray)
    grad[:, 1:] += dx
    grad[1:, :] += dy

    features = []
    patch_positions: list[tuple[int, int]] = []
    for y in range(0, h - _PATCH_SIZE + 1, _PATCH_STRIDE):
        for x in range(0, w - _PATCH_SIZE + 1, _PATCH_STRIDE):
            patch_positions.append((x, y))
            if len(patch_positions) > _PATCH_MAX:
                break
        if len(patch_positions) > _PATCH_MAX:
            break

    for x, y in patch_positions:
        sl = slice(y, y + _PATCH_SIZE), slice(x, x + _PATCH_SIZE)
        patch = arr[sl]
        gray_patch = gray[sl]
        residual_patch = residual[sl]
        grad_patch = grad[sl]
        sat_patch = sat[sl]

        mean_rgb = patch.mean(axis=(0, 1))
        std_rgb = patch.std(axis=(0, 1))
        gray_mean = float(gray_patch.mean())
        gray_std = float(gray_patch.std())
        edge_density = float(np.mean(grad_patch > 20.0))
        lap_var = float(_laplacian_var(gray_patch))
        entropy = float(_entropy(gray_patch))
        noise_std = float(residual_patch.std())
        sat_mean = float(sat_patch.mean())
        sat_std = float(sat_patch.std())

        features.append(
            [
                float(mean_rgb[0]),
                float(mean_rgb[1]),
                float(mean_rgb[2]),
                float(std_rgb[0]),
                float(std_rgb[1]),
                float(std_rgb[2]),
                gray_mean,
                gray_std,
                edge_density,
                lap_var,
                entropy,
                noise_std,
                sat_mean,
                sat_std,
            ]
        )

    if not features:
        return None, {"ok": False, "reason": "no_patches"}

    feats = np.asarray(features, dtype="float32")
    mean = feats.mean(axis=0)
    std = feats.std(axis=0)
    std = np.where(std < 1e-6, 1.0, std)
    z = (feats - mean) / std
    anomaly = np.sqrt(np.mean(np.square(z), axis=1))

    score_scale = np.percentile(anomaly, 95) if anomaly.size else 1.0
    score_scale = float(max(score_scale, 1e-6))
    scores = np.clip(anomaly / score_scale, 0.0, 1.0)

    heat = np.zeros((h, w), dtype="float32")
    for (x, y), score in zip(patch_positions, scores, strict=False):
        heat[y : y + _PATCH_SIZE, x : x + _PATCH_SIZE] = np.maximum(
            heat[y : y + _PATCH_SIZE, x : x + _PATCH_SIZE], score
        )

    heat_img = Image.fromarray(np.clip(heat * 255.0, 0, 255).astype("uint8"), mode="L")

    patch_analysis = {
        "ok": True,
        "patch_size": _PATCH_SIZE,
        "stride": _PATCH_STRIDE,
        "grid": {
            "rows": int(math.floor((h - _PATCH_SIZE) / _PATCH_STRIDE) + 1),
            "cols": int(math.floor((w - _PATCH_SIZE) / _PATCH_STRIDE) + 1),
        },
        "feature_names": [
            "mean_r",
            "mean_g",
            "mean_b",
            "std_r",
            "std_g",
            "std_b",
            "gray_mean",
            "gray_std",
            "edge_density",
            "laplacian_var",
            "entropy",
            "noise_std",
            "saturation_mean",
            "saturation_std",
        ],
        "vectors_truncated": len(features) >= _PATCH_MAX,
        "max_vectors": _PATCH_MAX,
        "vectors": [[round(v, 4) for v in row] for row in feats.tolist()],
        "anomaly_scores": [round(float(s), 4) for s in scores.tolist()],
    }

    return heat_img, patch_analysis


def _box_blur(gray: "numpy.ndarray") -> "numpy.ndarray":
    import numpy as np  # type: ignore

    padded = np.pad(gray, 1, mode="edge")
    blur = (
        padded[0:-2, 0:-2]
        + padded[0:-2, 1:-1]
        + padded[0:-2, 2:]
        + padded[1:-1, 0:-2]
        + padded[1:-1, 1:-1]
        + padded[1:-1, 2:]
        + padded[2:, 0:-2]
        + padded[2:, 1:-1]
        + padded[2:, 2:]
    ) / 9.0
    return blur.astype("float32")


def _laplacian_var(gray: "numpy.ndarray") -> float:
    import numpy as np  # type: ignore

    padded = np.pad(gray, 1, mode="edge")
    lap = (
        -4 * padded[1:-1, 1:-1]
        + padded[1:-1, :-2]
        + padded[1:-1, 2:]
        + padded[:-2, 1:-1]
        + padded[2:, 1:-1]
    )
    return float(np.var(lap))


def _entropy(gray: "numpy.ndarray") -> float:
    import numpy as np  # type: ignore

    vals = np.clip(gray, 0, 255).astype("uint8")
    hist = np.bincount(vals.flatten(), minlength=256).astype("float32")
    total = hist.sum()
    if total <= 0:
        return 0.0
    p = hist / total
    p = p[p > 0]
    return float(-(p * np.log2(p)).sum())

def _normalize_map(image: Image.Image) -> Image.Image:
    hist = image.histogram()
    p = _percentile_from_hist(hist, 0.95)
    if p is None or p <= 1:
        return image
    scale = 255.0 / p
    return image.point(lambda v: min(255, int(v * scale)))


def _fuse_maps(maps: Iterable[Image.Image]) -> Image.Image:
    maps_list = list(maps)
    if not maps_list:
        return Image.new("L", (1, 1), 0)
    fused = maps_list[0].copy()
    for layer in maps_list[1:]:
        fused = ImageChops.add(fused, layer, scale=1.0, offset=0)
    denom = max(1, len(maps_list))
    return fused.point(lambda v: min(255, int(v / denom)))


def _percentile_from_hist(hist: list[int] | None, pct: float) -> float | None:
    if not hist or pct <= 0:
        return None
    total = sum(hist)
    if total <= 0:
        return None
    target = total * pct
    running = 0
    for idx, count in enumerate(hist):
        running += count
        if running >= target:
            return float(idx)
    return float(len(hist) - 1)


def _hotspot_ratio(image: Image.Image | None) -> float | None:
    if image is None:
        return None
    hist = image.histogram()
    threshold = _percentile_from_hist(hist, 0.98)
    if threshold is None:
        return None
    threshold = max(1, int(threshold))
    total = sum(hist)
    if total <= 0:
        return None
    hot = sum(hist[threshold:])
    return round(float(hot / total), 4)


def _extract_regions(*, mask: Image.Image, fused: Image.Image, scale_x: float, scale_y: float) -> list[dict]:
    w, h = mask.size
    mask_px = mask.load()
    fused_px = fused.load()
    visited = bytearray(w * h)
    regions: list[dict] = []

    def idx(x: int, y: int) -> int:
        return y * w + x

    for y in range(h):
        for x in range(w):
            if mask_px[x, y] == 0:
                continue
            pos = idx(x, y)
            if visited[pos]:
                continue
            stack = [(x, y)]
            visited[pos] = 1
            min_x = max_x = x
            min_y = max_y = y
            area = 0
            intensity_sum = 0.0
            while stack:
                cx, cy = stack.pop()
                area += 1
                intensity_sum += fused_px[cx, cy]
                if cx < min_x:
                    min_x = cx
                if cx > max_x:
                    max_x = cx
                if cy < min_y:
                    min_y = cy
                if cy > max_y:
                    max_y = cy
                for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
                    if nx < 0 or ny < 0 or nx >= w or ny >= h:
                        continue
                    npos = idx(nx, ny)
                    if visited[npos] or mask_px[nx, ny] == 0:
                        continue
                    visited[npos] = 1
                    stack.append((nx, ny))

            area_ratio = area / max(1, w * h)
            if area_ratio < _MIN_REGION_AREA_RATIO:
                continue
            score = intensity_sum / max(1, area) / 255.0
            region = {
                "x": int(min_x * scale_x),
                "y": int(min_y * scale_y),
                "w": max(1, int((max_x - min_x + 1) * scale_x)),
                "h": max(1, int((max_y - min_y + 1) * scale_y)),
                "score": round(float(score), 3),
                "area_ratio": round(float(area_ratio), 4),
            }
            regions.append(region)

    regions.sort(key=lambda r: (r["score"], r["area_ratio"]), reverse=True)
    return regions[:_MAX_REGIONS]


def extract_regions_from_heatmap(
    *, heatmap: Image.Image, image_size: tuple[int, int], hotspot_pct: float = _HOTSPOT_PCT
) -> list[dict]:
    """Extract suspect regions from a heatmap, scaled to the original image size."""
    if heatmap.mode != "L":
        heatmap = heatmap.convert("L")
    h_w, h_h = heatmap.size
    if h_w <= 0 or h_h <= 0:
        return []
    orig_w, orig_h = image_size
    scale_x = orig_w / h_w
    scale_y = orig_h / h_h
    threshold = _percentile_from_hist(heatmap.histogram(), hotspot_pct)
    if threshold is None:
        threshold = 200
    threshold = max(180, int(threshold))
    mask = heatmap.point(lambda v: 255 if v >= threshold else 0)
    mask = mask.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.MinFilter(3))
    return _extract_regions(mask=mask, fused=heatmap, scale_x=scale_x, scale_y=scale_y)


def _encode_png_base64(image: Image.Image) -> str:
    buf = io.BytesIO()
    image.save(buf, format="PNG")
    return base64.b64encode(buf.getvalue()).decode("ascii")


def _colorize_heatmap(heatmap: Image.Image) -> Image.Image:
    gray = heatmap.convert("L")
    stretched = ImageOps.autocontrast(gray)
    colored = ImageOps.colorize(stretched, black=(0, 0, 0), mid=(255, 96, 0), white=(255, 255, 0))
    alpha = stretched.point(lambda v: 0 if v < 16 else min(220, int(v * 0.9)))
    colored.putalpha(alpha)
    return colored


def _colorize_mask(mask: Image.Image) -> Image.Image:
    gray = mask.convert("L")
    overlay = Image.new("RGBA", gray.size, (255, 72, 48, 0))
    alpha = gray.point(lambda v: 180 if v > 0 else 0)
    overlay.putalpha(alpha)
    return overlay
