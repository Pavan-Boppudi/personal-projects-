"""Runtime configuration for AI-generated detection."""

from __future__ import annotations

from dataclasses import dataclass
import os


def _get_bool(name: str, default: bool) -> bool:
    raw = os.getenv(name)
    if raw is None:
        return default
    return raw.strip().lower() in {"1", "true", "yes", "on"}


def _get_float(name: str, default: float) -> float:
    raw = os.getenv(name)
    if raw is None:
        return default
    try:
        return float(raw)
    except ValueError:
        return default


def _get_int(name: str, default: int) -> int:
    raw = os.getenv(name)
    if raw is None:
        return default
    try:
        return int(raw)
    except ValueError:
        return default


def _get_int_list(name: str, default: tuple[int, ...]) -> tuple[int, ...]:
    raw = os.getenv(name)
    if raw is None:
        return default
    values: list[int] = []
    for part in raw.split(","):
        part = part.strip()
        if not part:
            continue
        try:
            values.append(int(part))
        except ValueError:
            continue
    return tuple(values) or default


@dataclass(frozen=True)
class AiDetectionConfig:
    tta_enabled: bool = True
    tta_jpeg_qualities: tuple[int, ...] = (95, 85, 70)
    tta_downscale_max: int = 512
    tta_blur_radius: float = 1.0
    tta_max_variants: int = 6
    tta_min_scores: int = 3
    stability_max_std: float = 0.2
    stability_max_range: float = 0.6
    high_threshold: float = 0.58
    low_threshold: float = 0.42
    extreme_margin: float = 0.08
    c2pa_enabled: bool = True
    c2pa_tool_path: str | None = None
    c2pa_timeout_seconds: float = 2.0
    c2pa_max_json_bytes: int = 400_000

    @classmethod
    def from_env(cls) -> "AiDetectionConfig":
        return cls(
            tta_enabled=_get_bool("AI_DETECT_TTA_ENABLED", True),
            tta_jpeg_qualities=_get_int_list("AI_DETECT_TTA_JPEG_QUALITIES", cls.tta_jpeg_qualities),
            tta_downscale_max=_get_int("AI_DETECT_TTA_DOWNSCALE_MAX", cls.tta_downscale_max),
            tta_blur_radius=_get_float("AI_DETECT_TTA_BLUR_RADIUS", cls.tta_blur_radius),
            tta_max_variants=_get_int("AI_DETECT_TTA_MAX_VARIANTS", cls.tta_max_variants),
            tta_min_scores=_get_int("AI_DETECT_TTA_MIN_SCORES", cls.tta_min_scores),
            stability_max_std=_get_float("AI_DETECT_STABILITY_MAX_STD", cls.stability_max_std),
            stability_max_range=_get_float("AI_DETECT_STABILITY_MAX_RANGE", cls.stability_max_range),
            high_threshold=_get_float("AI_DETECT_HIGH_THRESHOLD", cls.high_threshold),
            low_threshold=_get_float("AI_DETECT_LOW_THRESHOLD", cls.low_threshold),
            extreme_margin=_get_float("AI_DETECT_EXTREME_MARGIN", cls.extreme_margin),
            c2pa_enabled=_get_bool("C2PA_ENABLED", True),
            c2pa_tool_path=os.getenv("C2PATOOL_PATH"),
            c2pa_timeout_seconds=_get_float("C2PA_TIMEOUT_SECONDS", cls.c2pa_timeout_seconds),
            c2pa_max_json_bytes=_get_int("C2PA_MAX_JSON_BYTES", cls.c2pa_max_json_bytes),
        )
