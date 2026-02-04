"""Step: EXIF/PNG metadata summary."""

from __future__ import annotations

from PIL import ExifTags

from backend.domain.images._20_pil_decode import decode_image
from backend.domain.images._30_metrics import compute_metrics


def metadata_analysis_step(*, image_bytes: bytes, filename: str, content_type: str | None) -> dict:
    _ = filename, content_type
    decoded = decode_image(image_bytes=image_bytes)
    if decoded.image is None:
        return {
            "name": "metadata_analysis",
            "ok": False,
            "details": {
                "error": decoded.error,
            },
        }
    image = decoded.image
    metrics = compute_metrics(image=image)

    icc_profile = image.info.get("icc_profile") if hasattr(image, "info") else None
    gps_lat, gps_lon = _extract_gps_lat_lon(image)
    c2pa_present = _c2pa_present(image_bytes)

    return {
        "name": "metadata_analysis",
        "ok": True,
        "details": {
            "mime_type": decoded.mime_type,
            "exif": {
                "present": decoded.exif_present,
                "software": decoded.exif_software,
                "datetime": decoded.exif_datetime,
            },
            "gps": {
                "present": gps_lat is not None or gps_lon is not None,
                "lat": gps_lat,
                "lon": gps_lon,
            },
            "c2pa": {"present": c2pa_present},
            "jpeg_analysis": {
                "present": (decoded.mime_type or "").lower() == "image/jpeg",
                "quality_estimate": metrics.jpeg_quality_estimate,
                "blockiness": metrics.jpeg_blockiness,
                "qtable_ratio_mean": metrics.jpeg_qtable_ratio_mean,
                "qtable_ratio_std": metrics.jpeg_qtable_ratio_std,
            },
            "icc_profile": {"present": bool(icc_profile)},
            "strings": {
                "png_text_keys": decoded.png_text_keys,
                "png_text_has_ai_terms": decoded.png_text_has_ai_terms,
            },
        },
    }


def _extract_gps_lat_lon(image) -> tuple[float | None, float | None]:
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
        parts = []
        for v in value:
            if isinstance(v, (tuple, list)) and len(v) == 2:
                parts.append(v[0] / v[1] if v[1] else 0.0)
            else:
                parts.append(float(v))
        deg = parts[0] + parts[1] / 60 + parts[2] / 3600
        if isinstance(ref, str) and ref.upper() in {"S", "W"}:
            deg = -deg
        return float(deg)
    except Exception:  # noqa: BLE001
        return None


def _c2pa_present(image_bytes: bytes) -> bool:
    window = image_bytes[: 1024 * 256].lower()
    return any(token in window for token in (b"c2pa", b"c2pa.manifest", b"c2pa.claim", b"xmp"))
