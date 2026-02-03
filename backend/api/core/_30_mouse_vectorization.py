"""Low-latency mouse/gesture vectorization helpers."""

from __future__ import annotations

from array import array
from dataclasses import dataclass
import math
from statistics import mean, pstdev
from typing import Iterable, Sequence

MOUSE_CLICK_TYPES = {1, 2, 3, 4}
TOUCH_CLICK_TYPES = {5, 6, 7, 8}
CLICK_INTERVAL_TYPES = {1, 2, 3, 5, 6, 7}

METRIC_STATS = ("mean", "p50", "p90", "cv")
METRIC_ORDER = (
    "duration_ms",
    "path_length",
    "displacement",
    "avg_velocity",
    "peak_velocity",
    "peak_accel",
    "jerk_energy",
    "curvature_ratio",
    "tremor",
    "overshoot",
    "straightness",
    "interval",
    "click_interval",
    "scroll_delta",
)


@dataclass(frozen=True)
class MouseVectorConfig:
    """Configuration for fast mouse vectorization."""

    vector_dim: int = 256
    min_events: int = 5
    model_version: str = "fastproj_v1"
    feature_version: str = "mouse_v1"
    projection_seed: int = 910_037
    projection_heads: int = 2


def vectorize_mouse_gestures(
    gestures: Sequence[Sequence[object]] | None,
    config: MouseVectorConfig | None = None,
) -> dict:
    """Generate a fast, deterministic embedding vector for mouse gestures."""

    if config is None:
        config = MouseVectorConfig()

    if not gestures:
        return _empty_result("insufficient_data", config)

    parsed = [_parse_gesture(gesture) for gesture in gestures]
    parsed = [gesture for gesture in parsed if gesture]
    if not parsed:
        return _empty_result("invalid_payload", config)

    if len(parsed) < config.min_events:
        return _empty_result("insufficient_data", config, event_count=len(parsed))

    features = _extract_features(parsed)
    feature_vector, feature_names = _flatten_features(features)
    projected = _project_features(
        feature_vector,
        config.vector_dim,
        config.projection_seed,
        config.projection_heads,
    )
    norm = _l2_norm(projected)
    if norm > 0:
        projected = [value / norm for value in projected]

    return {
        "status": "ok",
        "vector_dim": config.vector_dim,
        "model_version": config.model_version,
        "feature_version": config.feature_version,
        "vector": projected,
        "event_count": len(parsed),
        "sample_count": features.get("gesture_count", len(parsed)),
        "components": {
            "feature_count": len(feature_vector),
            "feature_names": feature_names,
            "features": features,
            "vector_norm": norm,
        },
    }


def pack_vector(values: Sequence[float]) -> bytes:
    """Pack a float list into a compact float32 blob."""

    return array("f", values).tobytes()


def unpack_vector(blob: bytes) -> list[float]:
    """Unpack a float32 blob into a float list."""

    arr = array("f")
    arr.frombytes(blob)
    return list(arr)


def cosine_distance(a: Sequence[float], b: Sequence[float]) -> float:
    """Return cosine distance between two vectors (1 - cosine similarity)."""

    if not a or not b or len(a) != len(b):
        return 1.0
    dot = 0.0
    norm_a = 0.0
    norm_b = 0.0
    for va, vb in zip(a, b):
        dot += va * vb
        norm_a += va * va
        norm_b += vb * vb
    if norm_a <= 0 or norm_b <= 0:
        return 1.0
    return 1.0 - (dot / math.sqrt(norm_a * norm_b))


def profile_drift_distance(current: Sequence[float], baseline: Sequence[float]) -> float:
    """Alias for cosine distance to quantify profile drift."""

    return cosine_distance(current, baseline)


def _empty_result(status: str, config: MouseVectorConfig, event_count: int = 0) -> dict:
    return {
        "status": status,
        "vector_dim": config.vector_dim,
        "model_version": config.model_version,
        "feature_version": config.feature_version,
        "vector": [],
        "event_count": event_count,
        "sample_count": event_count,
        "components": {
            "feature_count": 0,
            "feature_names": [],
            "features": {},
            "vector_norm": 0.0,
        },
    }


def _parse_gesture(gesture: Sequence[object]) -> dict | None:
    if isinstance(gesture, (list, tuple)) and len(gesture) >= 12:
        origin_ts = _to_float(gesture[0])
        duration_ms = _to_float(gesture[1])
        if origin_ts is None or duration_ms is None:
            return None
        return {
            "origin_ts": origin_ts,
            "duration_ms": duration_ms,
            "path_length": _to_float(gesture[2]) or 0.0,
            "displacement": _to_float(gesture[3]) or 0.0,
            "avg_velocity": _to_float(gesture[4]) or 0.0,
            "peak_velocity": _to_float(gesture[5]) or 0.0,
            "peak_accel": _to_float(gesture[6]) or _to_float(gesture[7]) or 0.0,
            "jerk_energy": _to_float(gesture[7]) or 0.0,
            "curvature_ratio": _to_float(gesture[8]) or 0.0,
            "tremor": _to_float(gesture[9]) or 0.0,
            "overshoot": _to_float(gesture[10]) or 0.0,
            "click_type": _to_int(gesture[11]),
            "scroll_delta": _to_float(gesture[12]) if len(gesture) > 12 else None,
            "trusted": _to_bool(gesture[13]) if len(gesture) > 13 else None,
        }
    if isinstance(gesture, dict):
        origin_ts = _to_float(gesture.get("origin_ts") or gesture.get("originTs"))
        duration_ms = _to_float(gesture.get("duration_ms") or gesture.get("duration"))
        if origin_ts is None or duration_ms is None:
            return None
        return {
            "origin_ts": origin_ts,
            "duration_ms": duration_ms,
            "path_length": _to_float(gesture.get("path_length")) or 0.0,
            "displacement": _to_float(gesture.get("displacement")) or 0.0,
            "avg_velocity": _to_float(gesture.get("avg_velocity")) or 0.0,
            "peak_velocity": _to_float(gesture.get("peak_velocity")) or 0.0,
            "peak_accel": _to_float(gesture.get("peak_accel")) or 0.0,
            "jerk_energy": _to_float(gesture.get("jerk_energy")) or 0.0,
            "curvature_ratio": _to_float(gesture.get("curvature_ratio")) or 0.0,
            "tremor": _to_float(gesture.get("tremor")) or 0.0,
            "overshoot": _to_float(gesture.get("overshoot")) or 0.0,
            "click_type": _to_int(gesture.get("click_type")),
            "scroll_delta": _to_float(gesture.get("scroll_delta") or gesture.get("scrollDelta")),
            "trusted": _to_bool(gesture.get("trusted") or gesture.get("is_trusted")),
        }
    return None


def _extract_features(parsed: Sequence[dict]) -> dict:
    metrics = {
        "duration_ms": [],
        "path_length": [],
        "displacement": [],
        "avg_velocity": [],
        "peak_velocity": [],
        "peak_accel": [],
        "jerk_energy": [],
        "curvature_ratio": [],
        "tremor": [],
        "overshoot": [],
        "straightness": [],
        "interval": [],
        "click_interval": [],
        "scroll_delta": [],
    }

    origin_times = []
    click_times = []
    scroll_times = []
    trusted_values: list[bool] = []

    gesture_count = len(parsed)
    click_count = 0
    scroll_count = 0
    touch_count = 0
    mouse_count = 0
    micro_moves = 0

    for item in parsed:
        origin_times.append(item["origin_ts"])

        click_type = int(item.get("click_type") or 0)
        if click_type != 0:
            click_count += 1
        if click_type == 4:
            scroll_count += 1
            scroll_times.append(item["origin_ts"])
        if click_type in TOUCH_CLICK_TYPES:
            touch_count += 1
        if click_type in MOUSE_CLICK_TYPES:
            mouse_count += 1
        if click_type in CLICK_INTERVAL_TYPES:
            click_times.append(item["origin_ts"])

        duration = item.get("duration_ms") or 0.0
        displacement = item.get("displacement") or 0.0
        path_length = item.get("path_length") or 0.0

        if displacement < 5 and path_length < 8:
            micro_moves += 1

        metrics["duration_ms"].append(duration)
        metrics["path_length"].append(path_length)
        metrics["displacement"].append(displacement)
        metrics["avg_velocity"].append(item.get("avg_velocity") or 0.0)
        metrics["peak_velocity"].append(item.get("peak_velocity") or 0.0)
        metrics["peak_accel"].append(item.get("peak_accel") or 0.0)
        metrics["jerk_energy"].append(item.get("jerk_energy") or 0.0)
        metrics["curvature_ratio"].append(item.get("curvature_ratio") or 0.0)
        metrics["tremor"].append(item.get("tremor") or 0.0)
        metrics["overshoot"].append(item.get("overshoot") or 0.0)
        if path_length > 0:
            metrics["straightness"].append(displacement / path_length)

        scroll_delta = item.get("scroll_delta")
        if click_type == 4:
            delta = scroll_delta if isinstance(scroll_delta, (int, float)) else displacement
            metrics["scroll_delta"].append(abs(float(delta)))

        trusted = item.get("trusted")
        if isinstance(trusted, bool):
            trusted_values.append(trusted)

    intervals = _intervals(origin_times)
    metrics["interval"].extend(intervals)
    metrics["click_interval"].extend(_intervals(click_times))

    if scroll_times:
        _ = _intervals(scroll_times)

    gesture_rate = _gesture_rate(origin_times, metrics["duration_ms"])
    micro_move_ratio = micro_moves / gesture_count if gesture_count else 0.0
    untrusted_rate = None
    if trusted_values:
        untrusted_rate = sum(1 for value in trusted_values if not value) / len(trusted_values)

    overshoot_rate = _overshoot_rate(parsed, 120.0, 0.02)

    features: dict[str, float | None] = {
        "gesture_count": float(gesture_count),
        "click_count": float(click_count),
        "scroll_count": float(scroll_count),
        "touch_count": float(touch_count),
        "mouse_count": float(mouse_count),
        "gesture_rate": gesture_rate,
        "micro_move_ratio": micro_move_ratio,
        "untrusted_rate": untrusted_rate if untrusted_rate is not None else 0.0,
        "overshoot_rate": overshoot_rate if overshoot_rate is not None else 0.0,
    }

    for key, values in metrics.items():
        stats = _metric_stats(values)
        for stat_name, stat_value in stats.items():
            features[f"{key}_{stat_name}"] = stat_value

    return features


def _flatten_features(features: dict) -> tuple[list[float], list[str]]:
    ordered_names: list[str] = [
        "gesture_count",
        "click_count",
        "scroll_count",
        "touch_count",
        "mouse_count",
        "gesture_rate",
        "micro_move_ratio",
        "untrusted_rate",
        "overshoot_rate",
    ]
    for metric in METRIC_ORDER:
        for stat in METRIC_STATS:
            ordered_names.append(f"{metric}_{stat}")
    missing = [name for name in ordered_names if name not in features]
    if missing:
        for name in missing:
            features[name] = 0.0
    values: list[float] = []
    for name in ordered_names:
        values.append(_normalize_feature(name, features.get(name)))
    return values, ordered_names


def _metric_stats(values: Sequence[float]) -> dict[str, float]:
    if not values:
        return {name: 0.0 for name in METRIC_STATS}
    sorted_values = sorted(values)
    avg = mean(sorted_values)
    stdev = pstdev(sorted_values) if len(sorted_values) > 1 else 0.0
    cv = stdev / avg if avg else 0.0
    return {
        "mean": avg,
        "p50": _percentile(sorted_values, 0.5),
        "p90": _percentile(sorted_values, 0.9),
        "cv": cv,
    }


def _normalize_feature(name: str, value: float | None) -> float:
    if value is None:
        return 0.0
    value = float(value)
    if name.endswith(("_cv", "_ratio", "_rate")) or name in {"untrusted_rate"}:
        return max(0.0, min(5.0, value))
    return math.log1p(max(0.0, value))


def _project_features(
    values: Sequence[float],
    dim: int,
    seed: int,
    heads: int,
) -> list[float]:
    vector = [0.0 for _ in range(dim)]
    if dim <= 0:
        return vector
    for index, value in enumerate(values):
        if value == 0.0:
            continue
        for head in range(heads):
            h = _hash_u32(seed ^ (index * 0x9E3779B1 + head * 0x85EBCA6B))
            idx = h % dim
            sign = 1.0 if (h & 1) else -1.0
            vector[idx] += value * sign
    return vector


def _hash_u32(value: int) -> int:
    x = value & 0xFFFFFFFF
    x ^= x >> 16
    x = (x * 0x7FEB352D) & 0xFFFFFFFF
    x ^= x >> 15
    x = (x * 0x846CA68B) & 0xFFFFFFFF
    x ^= x >> 16
    return x


def _l2_norm(values: Sequence[float]) -> float:
    return math.sqrt(sum(value * value for value in values))


def _intervals(times: Sequence[float]) -> list[float]:
    if len(times) < 2:
        return []
    return [b - a for a, b in zip(times, times[1:]) if b - a >= 0]


def _gesture_rate(times: Sequence[float], durations: Sequence[float]) -> float:
    if not times:
        return 0.0
    start = min(times)
    end = max(times)
    window = max(1.0, end - start)
    return len(times) / (window / 1000.0)


def _overshoot_rate(
    parsed: Sequence[dict],
    displacement_min: float,
    overshoot_min: float,
) -> float | None:
    candidates = [
        item
        for item in parsed
        if (item.get("displacement") or 0.0) >= displacement_min
    ]
    if not candidates:
        return None
    with_overshoot = sum(
        1 for item in candidates if (item.get("overshoot") or 0.0) >= overshoot_min
    )
    return with_overshoot / len(candidates)


def _percentile(values: Sequence[float], quantile: float) -> float:
    if not values:
        return 0.0
    idx = int(round((len(values) - 1) * quantile))
    return values[max(0, min(len(values) - 1, idx))]


def _to_float(value: object) -> float | None:
    try:
        if value is None:
            return None
        return float(value)
    except (TypeError, ValueError):
        return None


def _to_int(value: object) -> int:
    try:
        if value is None:
            return 0
        return int(value)
    except (TypeError, ValueError):
        return 0


def _to_bool(value: object) -> bool | None:
    if isinstance(value, bool):
        return value
    if isinstance(value, (int, float)) and value in (0, 1):
        return bool(value)
    return None
