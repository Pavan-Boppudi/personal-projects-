"""Step: compute forensic signals and localization heatmaps."""

from __future__ import annotations

from backend.domain.localization._00_localize import localize_suspects
from backend.domain.signals._00_extract import extract_signals


def forensic_signals_step(*, image_bytes: bytes, filename: str, content_type: str | None) -> dict:
    _ = filename, content_type
    signals = extract_signals(image_bytes=image_bytes)
    localization = localize_suspects(image_bytes=image_bytes)
    return {
        "name": "forensic_signals",
        "ok": True,
        "details": {
            "signals": signals,
            "localization": localization,
        },
    }
