"""Shared helpers for deterministic rules."""

from __future__ import annotations


def pixels_from(signals: dict) -> int | None:
    width = signals.get("width")
    height = signals.get("height")
    if width is None or height is None:
        return None
    try:
        pixels = int(width) * int(height)
    except Exception:  # noqa: BLE001
        return None
    return pixels if pixels > 0 else None


def aspect_ratio(signals: dict) -> float | None:
    width = signals.get("width")
    height = signals.get("height")
    if width is None or height is None:
        return None
    try:
        if height == 0:
            return None
        return float(width / height)
    except Exception:  # noqa: BLE001
        return None


def avg_entropy(signals: dict) -> float | None:
    values = signals.get("color_entropy")
    if not values:
        return None
    try:
        return float(sum(values) / len(values))
    except Exception:  # noqa: BLE001
        return None


def entropy_range(signals: dict) -> float | None:
    values = signals.get("color_entropy")
    if not values:
        return None
    try:
        return float(max(values) - min(values))
    except Exception:  # noqa: BLE001
        return None


def max_std(signals: dict) -> float | None:
    values = signals.get("std_rgb")
    if not values:
        return None
    try:
        return float(max(values))
    except Exception:  # noqa: BLE001
        return None


def min_std(signals: dict) -> float | None:
    values = signals.get("std_rgb")
    if not values:
        return None
    try:
        return float(min(values))
    except Exception:  # noqa: BLE001
        return None
