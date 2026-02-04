"""Runtime configuration for tamper / edited-photo detection."""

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


def _get_str(name: str) -> str | None:
    raw = os.getenv(name)
    if raw is None:
        return None
    value = raw.strip()
    return value or None


@dataclass(frozen=True)
class TamperDetectionConfig:
    enabled: bool = True

    # Test-time augmentation for detector stability.
    tta_enabled: bool = True
    tta_jpeg_qualities: tuple[int, ...] = (95, 85, 70)
    tta_downscale_max: int = 640
    tta_blur_radius: float = 1.0
    tta_max_variants: int = 5
    tta_min_scores: int = 3
    stability_max_std: float = 0.15
    stability_max_range: float = 0.45

    # Localization / evidence thresholds.
    localization_hotspot_strong: float = 0.03
    region_score_strong: float = 0.45
    evidence_min_high: int = 2
    evidence_min_medium: int = 1

    model_score_strong: float = 0.65
    model_score_low: float = 0.35

    jpeg_grid_positive: float = 0.25
    double_jpeg_positive: float = 0.22
    resample_positive: float = 0.26
    copy_move_positive: float = 0.08

    global_processing_area_ratio: float = 0.35

    max_regions: int = 3
    max_side: int = 1024

    # External pretrained localization model endpoints.
    trufor_endpoint: str | None = None
    mvss_endpoint: str | None = None
    catnet_endpoint: str | None = None
    model_timeout_seconds: float = 6.0

    @classmethod
    def from_env(cls) -> "TamperDetectionConfig":
        return cls(
            enabled=_get_bool("TAMPER_DETECT_ENABLED", cls.enabled),
            tta_enabled=_get_bool("TAMPER_TTA_ENABLED", cls.tta_enabled),
            tta_jpeg_qualities=_get_int_list("TAMPER_TTA_JPEG_QUALITIES", cls.tta_jpeg_qualities),
            tta_downscale_max=_get_int("TAMPER_TTA_DOWNSCALE_MAX", cls.tta_downscale_max),
            tta_blur_radius=_get_float("TAMPER_TTA_BLUR_RADIUS", cls.tta_blur_radius),
            tta_max_variants=_get_int("TAMPER_TTA_MAX_VARIANTS", cls.tta_max_variants),
            tta_min_scores=_get_int("TAMPER_TTA_MIN_SCORES", cls.tta_min_scores),
            stability_max_std=_get_float("TAMPER_TTA_STABILITY_MAX_STD", cls.stability_max_std),
            stability_max_range=_get_float("TAMPER_TTA_STABILITY_MAX_RANGE", cls.stability_max_range),
            localization_hotspot_strong=_get_float(
                "TAMPER_LOCALIZATION_HOTSPOT_STRONG", cls.localization_hotspot_strong
            ),
            region_score_strong=_get_float("TAMPER_REGION_SCORE_STRONG", cls.region_score_strong),
            evidence_min_high=_get_int("TAMPER_EVIDENCE_MIN_HIGH", cls.evidence_min_high),
            evidence_min_medium=_get_int("TAMPER_EVIDENCE_MIN_MEDIUM", cls.evidence_min_medium),
            model_score_strong=_get_float("TAMPER_MODEL_SCORE_STRONG", cls.model_score_strong),
            model_score_low=_get_float("TAMPER_MODEL_SCORE_LOW", cls.model_score_low),
            jpeg_grid_positive=_get_float("TAMPER_JPEG_GRID_POSITIVE", cls.jpeg_grid_positive),
            double_jpeg_positive=_get_float("TAMPER_DOUBLE_JPEG_POSITIVE", cls.double_jpeg_positive),
            resample_positive=_get_float("TAMPER_RESAMPLE_POSITIVE", cls.resample_positive),
            copy_move_positive=_get_float("TAMPER_COPY_MOVE_POSITIVE", cls.copy_move_positive),
            global_processing_area_ratio=_get_float(
                "TAMPER_GLOBAL_PROCESSING_AREA_RATIO", cls.global_processing_area_ratio
            ),
            max_regions=_get_int("TAMPER_MAX_REGIONS", cls.max_regions),
            max_side=_get_int("TAMPER_MAX_SIDE", cls.max_side),
            trufor_endpoint=_get_str("TAMPER_TRUFOR_ENDPOINT"),
            mvss_endpoint=_get_str("TAMPER_MVSS_ENDPOINT"),
            catnet_endpoint=_get_str("TAMPER_CATNET_ENDPOINT"),
            model_timeout_seconds=_get_float("TAMPER_MODEL_TIMEOUT_SECONDS", cls.model_timeout_seconds),
        )
