"""Test-time augmentation for tamper detectors (robustness to laundering)."""

from __future__ import annotations

import io
import statistics
from dataclasses import dataclass
from typing import Callable

from PIL import Image, ImageFilter

from backend.domain.tamper_detection._00_config import TamperDetectionConfig
from backend.domain.images._20_pil_decode import decode_image


@dataclass(frozen=True)
class TTAVariant:
    name: str
    image_bytes: bytes


def generate_tta_variants(*, image_bytes: bytes, config: TamperDetectionConfig) -> list[TTAVariant]:
    variants: list[TTAVariant] = [TTAVariant("original", image_bytes)]

    decoded = decode_image(image_bytes=image_bytes)
    if decoded.image is None:
        return variants

    image = decoded.image.convert("RGB")

    for quality in config.tta_jpeg_qualities:
        if len(variants) >= config.tta_max_variants:
            break
        if quality < 40 or quality > 100:
            continue
        jpeg_bytes = _encode_jpeg(image, quality=quality)
        variants.append(TTAVariant(f"jpeg_q{quality}", jpeg_bytes))

    if len(variants) < config.tta_max_variants:
        downscaled = _downscale_upscale(image, config.tta_downscale_max)
        if downscaled is not None:
            variants.append(TTAVariant(f"down_up_{config.tta_downscale_max}", downscaled))

    if len(variants) < config.tta_max_variants:
        blurred = _blur_image(image, radius=config.tta_blur_radius)
        if blurred is not None:
            variants.append(TTAVariant(f"blur_{config.tta_blur_radius}", blurred))

    return variants[: config.tta_max_variants]


def compute_tta_scores(
    *,
    image_bytes: bytes,
    config: TamperDetectionConfig,
    scorer: Callable[[bytes], float | None],
) -> dict | None:
    variants = generate_tta_variants(image_bytes=image_bytes, config=config)
    scores: list[dict] = []
    for variant in variants:
        score = scorer(variant.image_bytes)
        if score is None:
            continue
        scores.append({"variant": variant.name, "score": float(score)})

    if not scores:
        return None

    values = [s["score"] for s in scores]
    median = statistics.median(values)
    mean = statistics.fmean(values)
    std = statistics.pstdev(values) if len(values) > 1 else 0.0
    score_range = max(values) - min(values)
    stable = (
        len(values) >= config.tta_min_scores
        and std <= config.stability_max_std
        and score_range <= config.stability_max_range
    )

    return {
        "variant_count": len(values),
        "scores": scores,
        "median": round(float(median), 6),
        "mean": round(float(mean), 6),
        "std": round(float(std), 6),
        "range": round(float(score_range), 6),
        "stable": stable,
    }


def _encode_jpeg(image: Image.Image, quality: int) -> bytes:
    buffer = io.BytesIO()
    image.save(buffer, format="JPEG", quality=quality, optimize=True)
    return buffer.getvalue()


def _downscale_upscale(image: Image.Image, target: int) -> bytes | None:
    if target <= 0:
        return None
    width, height = image.size
    max_side = max(width, height)
    if max_side <= target:
        return None
    scale = target / float(max_side)
    new_size = (max(1, int(width * scale)), max(1, int(height * scale)))
    small = image.resize(new_size, Image.BILINEAR)
    up = small.resize((width, height), Image.BILINEAR)
    return _encode_jpeg(up, quality=95)


def _blur_image(image: Image.Image, radius: float) -> bytes | None:
    if radius <= 0:
        return None
    blurred = image.filter(ImageFilter.GaussianBlur(radius=radius))
    return _encode_jpeg(blurred, quality=95)
