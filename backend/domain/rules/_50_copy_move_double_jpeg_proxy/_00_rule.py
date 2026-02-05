"""IND[C] rule: copy-move proxy + high-quality JPEG + high ELA max."""

from __future__ import annotations

from backend.domain.rules.shared import pixels_from


RULE_ID = "COPY_MOVE_DOUBLE_JPEG_PROXY_V1"
CATEGORY = "integrity"
RELIABILITY_CLASS = "IND[D]"

_MIN_CLONE_RATIO = 0.45
_MIN_ELA_MAX = 24.0
_MIN_QUALITY = 98
_MIN_PIXELS = 40_000


def evaluate(*, signals: dict) -> dict:
    if signals.get("container") != "jpeg":
        return {"triggered": False, "strength": 0.0, "notes": "Not JPEG."}
    clone_ratio = signals.get("clone_duplicate_ratio")
    ela_max = signals.get("ela_max")
    quality = signals.get("jpeg_quality_estimate")
    pixels = pixels_from(signals)
    if clone_ratio is None or ela_max is None or quality is None or pixels is None:
        return {"triggered": False, "strength": 0.0, "notes": "Missing clone/ela/quality/pixels."}
    triggered = (
        float(clone_ratio) >= _MIN_CLONE_RATIO
        and float(ela_max) >= _MIN_ELA_MAX
        and int(quality) >= _MIN_QUALITY
        and pixels >= _MIN_PIXELS
    )
    return {
        "triggered": bool(triggered),
        "strength": 0.2 if triggered else 0.0,
        "notes": (
            f"clone_ratio={clone_ratio:.3f} ela_max={ela_max:.1f} "
            f"quality={quality} pixels={pixels}"
        ),
    }
