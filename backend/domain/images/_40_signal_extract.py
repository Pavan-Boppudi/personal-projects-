"""Compose Pillow-based signals into a stable dict."""

from __future__ import annotations

import io

from PIL import ExifTags, Image, ImageChops, ImageStat

from backend.domain.images._20_pil_decode import decode_image
from backend.domain.images._30_metrics import compute_metrics


DEFAULT_IMAGE_SIGNALS = {
    "exif_present": None,
    "exif_software": None,
    "exif_datetime": None,
    "mime_type": None,
    "mean_rgb": None,
    "std_rgb": None,
    "brightness": None,
    "contrast": None,
    "sharpness": None,
    "edge_density": None,
    "color_entropy": None,
    "ela_mean": None,
    "ela_max": None,
    "noise_residual_mean": None,
    "noise_residual_std": None,
    "noise_residual_p95": None,
    "resample_periodicity": None,
    "moire_score": None,
    "banding_score": None,
    "halftone_score": None,
    "cfa_residual_corr": None,
    "block_var_ratio": None,
    "block_var_std": None,
    "jpeg_quality_estimate": None,
    "jpeg_blockiness": None,
    "jpeg_qtable_ratio_mean": None,
    "jpeg_qtable_ratio_std": None,
    "png_text_keys": [],
    "png_text_has_ai_terms": False,
    "compression_ratio": None,
    "clone_duplicate_ratio": None,
    "hidden_pixels_ratio": None,
    "transparent_pixels_ratio": None,
    "thumbnail_diff_mean": None,
    "c2pa_present": None,
    "exif_gps_present": None,
    "exif_gps_lat": None,
    "exif_gps_lon": None,
}


def extract_image_signals(*, image_bytes: bytes, width: int | None, height: int | None) -> dict:
    signals = dict(DEFAULT_IMAGE_SIGNALS)
    decoded = decode_image(image_bytes=image_bytes)
    signals.update(
        {
            "exif_present": decoded.exif_present,
            "exif_software": decoded.exif_software,
            "exif_datetime": decoded.exif_datetime,
            "mime_type": decoded.mime_type,
            "png_text_keys": decoded.png_text_keys,
            "png_text_has_ai_terms": decoded.png_text_has_ai_terms,
        }
    )

    if decoded.image is None:
        signals["compression_ratio"] = _compression_ratio(
            size_bytes=len(image_bytes), width=width, height=height
        )
        return signals

    metrics = compute_metrics(image=decoded.image)
    signals.update(
        {
            "mean_rgb": metrics.mean_rgb,
            "std_rgb": metrics.std_rgb,
            "brightness": metrics.brightness,
            "contrast": metrics.contrast,
            "sharpness": metrics.sharpness,
            "edge_density": metrics.edge_density,
            "color_entropy": metrics.color_entropy,
            "ela_mean": metrics.ela_mean,
            "ela_max": metrics.ela_max,
            "noise_residual_mean": metrics.noise_residual_mean,
            "noise_residual_std": metrics.noise_residual_std,
            "noise_residual_p95": metrics.noise_residual_p95,
            "resample_periodicity": metrics.resample_periodicity,
            "moire_score": metrics.moire_score,
            "banding_score": metrics.banding_score,
            "halftone_score": metrics.halftone_score,
            "cfa_residual_corr": metrics.cfa_residual_corr,
            "block_var_ratio": metrics.block_var_ratio,
            "block_var_std": metrics.block_var_std,
            "jpeg_quality_estimate": metrics.jpeg_quality_estimate,
            "jpeg_blockiness": metrics.jpeg_blockiness,
            "jpeg_qtable_ratio_mean": metrics.jpeg_qtable_ratio_mean,
            "jpeg_qtable_ratio_std": metrics.jpeg_qtable_ratio_std,
        }
    )
    clone_ratio = _clone_duplicate_ratio(decoded.image)
    hidden_ratio, transparent_ratio = _hidden_pixel_ratios(decoded.image)
    thumb_diff = _thumbnail_diff_mean(decoded.image)
    gps_lat, gps_lon = _extract_gps_lat_lon(decoded.image)
    signals.update(
        {
            "clone_duplicate_ratio": clone_ratio,
            "hidden_pixels_ratio": hidden_ratio,
            "transparent_pixels_ratio": transparent_ratio,
            "thumbnail_diff_mean": thumb_diff,
            "c2pa_present": _c2pa_present(image_bytes),
            "exif_gps_present": gps_lat is not None or gps_lon is not None,
            "exif_gps_lat": gps_lat,
            "exif_gps_lon": gps_lon,
        }
    )
    signals["compression_ratio"] = _compression_ratio(
        size_bytes=len(image_bytes), width=width, height=height
    )
    return signals


def _compression_ratio(*, size_bytes: int, width: int | None, height: int | None) -> float | None:
    if width is None or height is None:
        return None
    pixels = width * height
    if pixels <= 0:
        return None
    return float(size_bytes / pixels)


def _clone_duplicate_ratio(image: Image.Image) -> float | None:
    try:
        gray = image.convert("L")
    except Exception:  # noqa: BLE001
        return None
    if max(gray.size) > 256:
        gray.thumbnail((256, 256), Image.BILINEAR)
    w, h = gray.size
    block = 16
    if w < block * 2 or h < block * 2:
        return None
    blocks_x = w // block
    blocks_y = h // block
    if blocks_x == 0 or blocks_y == 0:
        return None
    hashes: dict[tuple[int, ...], list[tuple[int, int]]] = {}
    for by in range(blocks_y):
        for bx in range(blocks_x):
            left = bx * block
            top = by * block
            tile = gray.crop((left, top, left + block, top + block))
            small = tile.resize((4, 4), Image.BILINEAR)
            data = list(small.getdata())
            key = tuple(int(v // 16) for v in data)
            hashes.setdefault(key, []).append((bx, by))
    duplicates = 0
    for coords in hashes.values():
        if len(coords) >= 2:
            duplicates += len(coords)
    total_blocks = blocks_x * blocks_y
    if total_blocks == 0:
        return None
    return float(duplicates / total_blocks)


def _hidden_pixel_ratios(image: Image.Image) -> tuple[float | None, float | None]:
    if image.mode not in {"RGBA", "LA"} and "transparency" not in (image.info or {}):
        return None, None
    rgba = image.convert("RGBA")
    pixels = list(rgba.getdata())
    total = len(pixels)
    if total == 0:
        return None, None
    hidden = 0
    transparent = 0
    for r, g, b, a in pixels:
        if a == 0:
            transparent += 1
            if r or g or b:
                hidden += 1
    return float(hidden / total), float(transparent / total)


def _thumbnail_diff_mean(image: Image.Image) -> float | None:
    if not hasattr(image, "getexif"):
        return None
    try:
        exif = image.getexif()
    except Exception:  # noqa: BLE001
        return None
    getter = getattr(exif, "get_thumbnail", None)
    if not callable(getter):
        return None
    thumb_bytes = getter()
    if not thumb_bytes:
        return None
    try:
        thumb = Image.open(io.BytesIO(thumb_bytes)).convert("RGB")
    except Exception:  # noqa: BLE001
        return None
    if max(thumb.size) > 128:
        thumb.thumbnail((128, 128), Image.BILINEAR)
    base = image.copy().convert("RGB")
    base.thumbnail(thumb.size, Image.BILINEAR)
    diff = ImageChops.difference(base, thumb).convert("L")
    stat = ImageStat.Stat(diff)
    return float(stat.mean[0]) if stat.mean else None


def _extract_gps_lat_lon(image: Image.Image) -> tuple[float | None, float | None]:
    if not hasattr(image, "getexif"):
        return None, None
    try:
        exif = image.getexif()
    except Exception:  # noqa: BLE001
        return None, None
    if not exif:
        return None, None
    gps_info = None
    for tag, value in exif.items():
        name = ExifTags.TAGS.get(tag, tag)
        if name == "GPSInfo":
            gps_info = value
            break
    if gps_info is None:
        return None, None
    try:
        gps_data = dict(gps_info)
    except Exception:  # noqa: BLE001
        return None, None
    lat = _gps_to_deg(gps_data.get(2), gps_data.get(1))
    lon = _gps_to_deg(gps_data.get(4), gps_data.get(3))
    return lat, lon


def _gps_to_deg(value: object, ref: object) -> float | None:
    if value is None:
        return None
    try:
        parts = list(value)
    except Exception:  # noqa: BLE001
        return None
    if len(parts) < 3:
        return None

    def _ratio(v: object) -> float | None:
        try:
            if hasattr(v, "numerator") and hasattr(v, "denominator"):
                return float(v.numerator) / float(v.denominator)
            if isinstance(v, (tuple, list)) and len(v) == 2:
                return float(v[0]) / float(v[1])
            return float(v)
        except Exception:  # noqa: BLE001
            return None

    deg = _ratio(parts[0])
    minutes = _ratio(parts[1])
    seconds = _ratio(parts[2])
    if deg is None or minutes is None or seconds is None:
        return None
    result = deg + (minutes / 60.0) + (seconds / 3600.0)
    if str(ref).upper() in {"S", "W"}:
        result *= -1
    return float(result)


def _c2pa_present(image_bytes: bytes) -> bool:
    window = image_bytes[:5_000_000].lower()
    return any(token in window for token in (b"c2pa", b"c2pa.manifest", b"c2pa.claim", b"xmp"))
