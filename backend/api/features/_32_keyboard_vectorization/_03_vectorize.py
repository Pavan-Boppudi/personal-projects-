"""Deterministic keyboard vectorization."""

from __future__ import annotations

from dataclasses import dataclass
import math
from statistics import mean, median, pstdev
from typing import Sequence

KEY_FLAGS = {
    "REPEAT": 1 << 0,
    "COMPOSED": 1 << 1,
    "UNTRUSTED": 1 << 2,
    "MODIFIED": 1 << 3,
    "CAPS_LOCK": 1 << 4,
    "NUM_LOCK": 1 << 5,
    "SCROLL_LOCK": 1 << 6,
}

ZONE_LEFT = {1, 2, 3, 4, 5}
ZONE_RIGHT = {6, 7, 8, 9, 10}

SERIES_FEATURE_SUFFIXES = [
    "mean_ms",
    "median_ms",
    "std_ms",
    "cv",
    "p10_ms",
    "p25_ms",
    "p75_ms",
    "p90_ms",
    "min_ms",
    "max_ms",
    "iqr_ms",
    "mad_ms",
    "skew",
    "kurtosis",
    "trimmed_mean_10_ms",
    "winsor_mean_10_ms",
    "entropy",
    "gini",
    "burstiness",
    "trend_slope",
    "trend_r2",
    "autocorr_lag1",
    "autocorr_lag2",
    "rmssd",
]

EXTRA_FEATURES = [
    "event_count",
    "duration_ms",
    "dwell_count",
    "flight_count",
    "interkey_count",
    "keyup_count",
    "missing_keyup_ratio",
    "overlap_ratio",
    "negative_dwell_ratio",
    "min_dwell_ratio",
    "quantized_ratio_10ms",
    "quantized_ratio_16ms",
    "quantized_ratio_max",
    "pause_count_500ms",
    "pause_rate_500ms",
    "overlong_hold_ratio",
    "repeat_rate",
    "untrusted_rate",
    "composed_rate",
    "modified_rate",
    "caps_lock_rate",
    "num_lock_rate",
    "scroll_lock_rate",
    "same_finger_delta",
    "alternation_rate",
    "zone_max_freq",
    "correction_rate",
    "correction_cv",
    "backspace_rate",
    "delete_rate",
    "key_class_entropy",
    "zone_entropy",
    "zone_transition_entropy",
    "digraph_repeat_max",
    "interkey_jitter_ratio",
    "dwell_flight_ratio",
    "dwell_interkey_ratio",
    "flight_interkey_ratio",
    "avg_pressure",
    "pressure_std",
    "pressure_cv",
    "source_std_ratio",
    "source_pad_ratio",
    "source_virtual_ratio",
    "source_touch_ratio",
    "zone_left_ratio",
    "zone_right_ratio",
    "zone_unknown_ratio",
]


@dataclass(frozen=True)
class KeyboardVectorConfig:
    """Config for deterministic keyboard vectors."""

    min_events: int = 5
    max_duration_ms: float = 5000.0
    min_dwell_ms: float = 8.0
    pause_threshold_ms: float = 500.0
    quantization_tolerance_ms: float = 1.0
    quantization_steps_ms: tuple[float, ...] = (10.0, 16.6667)
    vector_dim: int = 256
    model_version: str = "kbio-kvec-v1"
    feature_version: str = "kbio-kfeat-v1"
    zones: tuple[int, ...] = tuple(range(1, 12))
    key_classes: tuple[str, ...] = (
        "ALPHA",
        "NUMBER",
        "SYMBOL",
        "SPACE",
        "ENTER",
        "BACKSPACE",
        "DELETE",
        "TAB",
        "ESCAPE",
        "ARROW",
        "MODIFIER",
        "FUNCTION",
        "UNKNOWN",
    )
    input_sources: tuple[str, ...] = ("STD", "PAD", "VIRTUAL", "TOUCH")


def build_keyboard_vector(
    events: Sequence[Sequence[object]] | None,
    config: KeyboardVectorConfig | None = None,
) -> dict:
    """Compute deterministic keyboard vector + features."""

    if config is None:
        config = KeyboardVectorConfig()

    if not events:
        return _empty_vector("insufficient_data", config)

    parsed = [_parse_event(event) for event in events]
    parsed = [event for event in parsed if event]
    if not parsed:
        return _empty_vector("invalid_payload", config)

    parsed.sort(key=lambda item: item["keydown"])
    event_count = len(parsed)
    if event_count < config.min_events:
        result = _empty_vector("insufficient_data", config)
        result["quality"]["event_count"] = event_count
        return result

    keydown_times = [item["keydown"] for item in parsed]
    keyup_times = [item["keyup"] for item in parsed if item["keyup"] is not None]
    zones = [item["zone_id"] for item in parsed]
    key_classes = [item["key_class"] for item in parsed]
    flags = [item["flags"] for item in parsed]
    sources = [item["source"] for item in parsed]
    pressures = [item["pressure"] for item in parsed if item["pressure"] is not None]

    dwell_times, missing_keyup, negative_dwell = _compute_dwell_times(
        parsed, config.max_duration_ms
    )
    flight_times, overlap_count, flight_total = _compute_flight_times(
        parsed, config.max_duration_ms
    )
    interkey_times = _compute_interkey_times(parsed, config.max_duration_ms)
    keyup_intervals = _compute_keyup_intervals(parsed, config.max_duration_ms)

    features: dict[str, float | None] = {}
    features.update(_series_features(dwell_times, "dwell"))
    features.update(_series_features(flight_times, "flight"))
    features.update(_series_features(interkey_times, "interkey"))
    features.update(_series_features(keyup_intervals, "keyup"))

    zone_features = _zone_features(zones, parsed, config)
    features.update(zone_features)
    key_class_features = _key_class_features(key_classes, config)
    features.update(key_class_features)

    quantized_ratio_10 = _quantized_ratio(
        interkey_times, (config.quantization_steps_ms[0],), config.quantization_tolerance_ms
    )
    quantized_ratio_16 = (
        _quantized_ratio(
            interkey_times,
            (config.quantization_steps_ms[1],),
            config.quantization_tolerance_ms,
        )
        if len(config.quantization_steps_ms) > 1
        else None
    )
    quantized_ratio_max = _max_defined(quantized_ratio_10, quantized_ratio_16)

    dwell_valid_total = len(dwell_times) + negative_dwell
    negative_dwell_ratio = (
        negative_dwell / dwell_valid_total if dwell_valid_total else None
    )
    missing_keyup_ratio = missing_keyup / event_count if event_count else None
    overlap_ratio = overlap_count / flight_total if flight_total else None
    min_dwell_ratio = _ratio_at_or_below(dwell_times, config.min_dwell_ms)
    pause_count_500 = _pause_count(interkey_times, config.pause_threshold_ms)
    pause_rate_500 = (
        pause_count_500 / len(interkey_times) if interkey_times else None
    )
    overlong_hold_ratio = _overlong_hold_ratio(dwell_times, config.max_duration_ms)

    repeat_rate = _flag_rate(flags, KEY_FLAGS["REPEAT"])
    untrusted_rate = _flag_rate(flags, KEY_FLAGS["UNTRUSTED"])
    composed_rate = _flag_rate(flags, KEY_FLAGS["COMPOSED"])
    modified_rate = _flag_rate(flags, KEY_FLAGS["MODIFIED"])
    caps_lock_rate = _flag_rate(flags, KEY_FLAGS["CAPS_LOCK"])
    num_lock_rate = _flag_rate(flags, KEY_FLAGS["NUM_LOCK"])
    scroll_lock_rate = _flag_rate(flags, KEY_FLAGS["SCROLL_LOCK"])

    same_finger_delta = _same_finger_penalty_delta(parsed)
    alternation_rate = _alternation_rate(zones)
    zone_max_freq = _zone_max_frequency(zones)

    correction_rate = _correction_rate(key_classes)
    correction_cv = _correction_interval_cv(parsed)
    backspace_rate = _key_class_rate(key_classes, "BACKSPACE")
    delete_rate = _key_class_rate(key_classes, "DELETE")

    key_class_entropy = _entropy_from_counts(
        [count for count in _key_class_counts(key_classes, config).values()]
    )
    zone_entropy = _entropy_from_counts(
        [count for count in _zone_counts(zones, config).values()]
    )
    zone_transition_entropy = _zone_transition_entropy(zones)
    digraph_repeat_max = _max_repeated_pattern_count(parsed)

    interkey_jitter_ratio = _jitter_ratio(interkey_times)
    dwell_flight_ratio = _ratio_of_means(dwell_times, flight_times)
    dwell_interkey_ratio = _ratio_of_means(dwell_times, interkey_times)
    flight_interkey_ratio = _ratio_of_means(flight_times, interkey_times)

    avg_pressure = mean(pressures) if pressures else None
    pressure_std = pstdev(pressures) if len(pressures) > 1 else None
    pressure_cv = _safe_cv(pressures)

    source_ratios = _source_ratios(sources, config)
    zone_side_ratios = _zone_side_ratios(zones)
    zone_unknown_ratio = _zone_unknown_ratio(zones)

    duration_ms = (
        max(keydown_times) - min(keydown_times) if keydown_times else None
    )

    extras = {
        "event_count": float(event_count),
        "duration_ms": duration_ms,
        "dwell_count": float(len(dwell_times)),
        "flight_count": float(len(flight_times)),
        "interkey_count": float(len(interkey_times)),
        "keyup_count": float(len(keyup_times)),
        "missing_keyup_ratio": missing_keyup_ratio,
        "overlap_ratio": overlap_ratio,
        "negative_dwell_ratio": negative_dwell_ratio,
        "min_dwell_ratio": min_dwell_ratio,
        "quantized_ratio_10ms": quantized_ratio_10,
        "quantized_ratio_16ms": quantized_ratio_16,
        "quantized_ratio_max": quantized_ratio_max,
        "pause_count_500ms": float(pause_count_500),
        "pause_rate_500ms": pause_rate_500,
        "overlong_hold_ratio": overlong_hold_ratio,
        "repeat_rate": repeat_rate,
        "untrusted_rate": untrusted_rate,
        "composed_rate": composed_rate,
        "modified_rate": modified_rate,
        "caps_lock_rate": caps_lock_rate,
        "num_lock_rate": num_lock_rate,
        "scroll_lock_rate": scroll_lock_rate,
        "same_finger_delta": same_finger_delta,
        "alternation_rate": alternation_rate,
        "zone_max_freq": zone_max_freq,
        "correction_rate": correction_rate,
        "correction_cv": correction_cv,
        "backspace_rate": backspace_rate,
        "delete_rate": delete_rate,
        "key_class_entropy": key_class_entropy,
        "zone_entropy": zone_entropy,
        "zone_transition_entropy": zone_transition_entropy,
        "digraph_repeat_max": float(digraph_repeat_max),
        "interkey_jitter_ratio": interkey_jitter_ratio,
        "dwell_flight_ratio": dwell_flight_ratio,
        "dwell_interkey_ratio": dwell_interkey_ratio,
        "flight_interkey_ratio": flight_interkey_ratio,
        "avg_pressure": avg_pressure,
        "pressure_std": pressure_std,
        "pressure_cv": pressure_cv,
        "source_std_ratio": source_ratios.get("STD"),
        "source_pad_ratio": source_ratios.get("PAD"),
        "source_virtual_ratio": source_ratios.get("VIRTUAL"),
        "source_touch_ratio": source_ratios.get("TOUCH"),
        "zone_left_ratio": zone_side_ratios.get("left"),
        "zone_right_ratio": zone_side_ratios.get("right"),
        "zone_unknown_ratio": zone_unknown_ratio,
    }

    for key in EXTRA_FEATURES:
        features[key] = extras.get(key)

    feature_order = _feature_order(config)
    feature_order_full = _feature_order_256(config)
    vector_dim = config.vector_dim
    vector_values = [_float_or_zero(features.get(name)) for name in feature_order]
    vector_normed, vector_norm = _l2_normalize(vector_values)

    quality = _quality(
        event_count,
        missing_keyup_ratio,
        composed_rate,
        config.min_events,
    )

    return {
        "status": "ok",
        "vector_dim": vector_dim,
        "model_version": config.model_version,
        "feature_version": config.feature_version,
        "vector": vector_normed,
        "features": {
            name: _float_or_zero(features.get(name)) for name in feature_order_full
        },
        "quality": {**quality, "vector_norm": vector_norm},
        "sample_count": event_count,
    }


def _empty_vector(status: str, config: KeyboardVectorConfig) -> dict:
    return {
        "status": status,
        "vector_dim": config.vector_dim,
        "model_version": config.model_version,
        "feature_version": config.feature_version,
        "vector": [],
        "features": {},
        "quality": {"score": 0.0, "event_count": 0},
        "sample_count": 0,
    }


def _parse_event(event: Sequence[object]) -> dict | None:
    if isinstance(event, (list, tuple)) and len(event) >= 6:
        try:
            zone_id = int(event[0]) if event[0] is not None else 0
        except (TypeError, ValueError):
            zone_id = 0
        key_class = str(event[2]) if len(event) > 2 and event[2] is not None else "UNKNOWN"
        keydown = _to_float(event[4])
        keyup = _to_float(event[5])
        pressure = _to_float(event[6]) if len(event) > 6 else None
        source = str(event[7]) if len(event) > 7 and event[7] is not None else "STD"
        flags = _to_int(event[8]) if len(event) > 8 else 0
        if keydown is None:
            return None
        return {
            "zone_id": zone_id,
            "key_class": key_class,
            "keydown": keydown,
            "keyup": keyup,
            "pressure": pressure,
            "source": source,
            "flags": flags,
        }
    if isinstance(event, dict):
        keydown = _to_float(event.get("ts_keydown") or event.get("keydown_ts"))
        keyup = _to_float(event.get("ts_keyup") or event.get("keyup_ts"))
        zone_id = _to_int(event.get("zone_id"))
        key_class = str(event.get("key_class") or event.get("class") or "UNKNOWN")
        pressure = _to_float(event.get("pressure"))
        source = str(event.get("source") or "STD")
        flags = _to_int(event.get("flags"))
        if keydown is None:
            return None
        return {
            "zone_id": zone_id,
            "key_class": key_class,
            "keydown": keydown,
            "keyup": keyup,
            "pressure": pressure,
            "source": source,
            "flags": flags,
        }
    return None


def _to_float(value: object) -> float | None:
    try:
        if value is None:
            return None
        return float(value)
    except (TypeError, ValueError):
        return None


def _float_or_zero(value: object) -> float:
    if value is None:
        return 0.0
    try:
        return float(value)
    except (TypeError, ValueError):
        return 0.0


def _l2_normalize(values: list[float]) -> tuple[list[float], float]:
    norm = math.sqrt(sum(v * v for v in values))
    if norm <= 0:
        return [0.0 for _ in values], 0.0
    return [v / norm for v in values], norm


def _to_int(value: object) -> int:
    try:
        if value is None:
            return 0
        return int(value)
    except (TypeError, ValueError):
        return 0


def _compute_dwell_times(parsed: Sequence[dict], cap: float) -> tuple[list[float], int, int]:
    dwell_times: list[float] = []
    missing = 0
    negative = 0
    for item in parsed:
        keydown = item["keydown"]
        keyup = item["keyup"]
        if keyup is None or keydown is None:
            missing += 1
            continue
        duration = keyup - keydown
        if duration < 0:
            negative += 1
            continue
        dwell_times.append(min(duration, cap))
    return dwell_times, missing, negative


def _compute_flight_times(parsed: Sequence[dict], cap: float) -> tuple[list[float], int, int]:
    flight_times: list[float] = []
    overlaps = 0
    total = 0
    for prev, curr in zip(parsed, parsed[1:]):
        if prev["keyup"] is None or curr["keydown"] is None:
            continue
        total += 1
        duration = curr["keydown"] - prev["keyup"]
        if duration < 0:
            overlaps += 1
            continue
        flight_times.append(min(duration, cap))
    return flight_times, overlaps, total


def _compute_interkey_times(parsed: Sequence[dict], cap: float) -> list[float]:
    interkey_times: list[float] = []
    for prev, curr in zip(parsed, parsed[1:]):
        if prev["keydown"] is None or curr["keydown"] is None:
            continue
        duration = curr["keydown"] - prev["keydown"]
        if duration < 0:
            continue
        interkey_times.append(min(duration, cap))
    return interkey_times


def _compute_keyup_intervals(parsed: Sequence[dict], cap: float) -> list[float]:
    keyup_times = [item["keyup"] for item in parsed if item["keyup"] is not None]
    intervals: list[float] = []
    for prev, curr in zip(keyup_times, keyup_times[1:]):
        duration = curr - prev
        if duration < 0:
            continue
        intervals.append(min(duration, cap))
    return intervals


def _series_features(values: Sequence[float], label: str) -> dict[str, float | None]:
    features: dict[str, float | None] = {}
    sorted_vals = sorted(values) if values else []
    n = len(sorted_vals)
    avg = mean(sorted_vals) if sorted_vals else None
    med = median(sorted_vals) if sorted_vals else None
    std = pstdev(sorted_vals) if n > 1 else None
    cv = _safe_cv(sorted_vals)
    p10 = _percentile(sorted_vals, 0.1)
    p25 = _percentile(sorted_vals, 0.25)
    p75 = _percentile(sorted_vals, 0.75)
    p90 = _percentile(sorted_vals, 0.9)
    min_val = sorted_vals[0] if sorted_vals else None
    max_val = sorted_vals[-1] if sorted_vals else None
    iqr = p75 - p25 if p75 is not None and p25 is not None else None
    mad = _mad(sorted_vals)
    skew = _skewness(sorted_vals)
    kurt = _kurtosis(sorted_vals)
    trimmed_mean = _trimmed_mean(sorted_vals, 0.1)
    winsor_mean = _winsor_mean(sorted_vals, 0.1)
    entropy = _binned_entropy(sorted_vals)
    gini = _gini(sorted_vals)
    burstiness = _burstiness(avg, std)
    trend_slope, trend_r2 = _trend(sorted_vals)
    autocorr1 = _autocorr(sorted_vals, 1)
    autocorr2 = _autocorr(sorted_vals, 2)
    rmssd = _rmssd(sorted_vals)

    values_map = {
        "mean_ms": avg,
        "median_ms": med,
        "std_ms": std,
        "cv": cv,
        "p10_ms": p10,
        "p25_ms": p25,
        "p75_ms": p75,
        "p90_ms": p90,
        "min_ms": min_val,
        "max_ms": max_val,
        "iqr_ms": iqr,
        "mad_ms": mad,
        "skew": skew,
        "kurtosis": kurt,
        "trimmed_mean_10_ms": trimmed_mean,
        "winsor_mean_10_ms": winsor_mean,
        "entropy": entropy,
        "gini": gini,
        "burstiness": burstiness,
        "trend_slope": trend_slope,
        "trend_r2": trend_r2,
        "autocorr_lag1": autocorr1,
        "autocorr_lag2": autocorr2,
        "rmssd": rmssd,
    }
    for suffix in SERIES_FEATURE_SUFFIXES:
        features[f"{label}_{suffix}"] = values_map.get(suffix)
    return features


def _percentile(values: Sequence[float], q: float) -> float | None:
    if not values:
        return None
    if q <= 0:
        return values[0]
    if q >= 1:
        return values[-1]
    pos = q * (len(values) - 1)
    lower = int(math.floor(pos))
    upper = int(math.ceil(pos))
    if lower == upper:
        return values[lower]
    weight = pos - lower
    return values[lower] * (1 - weight) + values[upper] * weight


def _mad(values: Sequence[float]) -> float | None:
    if not values:
        return None
    med = median(values)
    return median([abs(v - med) for v in values])


def _skewness(values: Sequence[float]) -> float | None:
    if len(values) < 3:
        return None
    avg = mean(values)
    std = pstdev(values)
    if std == 0:
        return 0.0
    n = len(values)
    return sum(((v - avg) / std) ** 3 for v in values) / n


def _kurtosis(values: Sequence[float]) -> float | None:
    if len(values) < 4:
        return None
    avg = mean(values)
    std = pstdev(values)
    if std == 0:
        return 0.0
    n = len(values)
    return sum(((v - avg) / std) ** 4 for v in values) / n - 3.0


def _trimmed_mean(values: Sequence[float], fraction: float) -> float | None:
    if not values:
        return None
    n = len(values)
    trim = int(n * fraction)
    if n - 2 * trim <= 0:
        return mean(values)
    trimmed = values[trim : n - trim]
    return mean(trimmed) if trimmed else mean(values)


def _winsor_mean(values: Sequence[float], fraction: float) -> float | None:
    if not values:
        return None
    n = len(values)
    if n == 0:
        return None
    lower = _percentile(values, fraction)
    upper = _percentile(values, 1 - fraction)
    if lower is None or upper is None:
        return mean(values)
    winsor = [min(max(v, lower), upper) for v in values]
    return mean(winsor)


def _binned_entropy(values: Sequence[float], bin_ms: float = 50.0) -> float | None:
    if len(values) < 2:
        return None
    max_val = max(values)
    bins = max(1, int(math.ceil(max_val / bin_ms)))
    counts = [0] * bins
    for value in values:
        idx = min(bins - 1, max(0, int(value / bin_ms)))
        counts[idx] += 1
    total = len(values)
    probs = [count / total for count in counts if count]
    if not probs:
        return 0.0
    entropy = -sum(p * math.log(p, 2) for p in probs)
    if bins <= 1:
        return 0.0
    return entropy / math.log(bins, 2)


def _gini(values: Sequence[float]) -> float | None:
    if not values:
        return None
    sorted_vals = sorted(values)
    n = len(sorted_vals)
    if n == 0:
        return None
    total = sum(sorted_vals)
    if total == 0:
        return 0.0
    cum = 0.0
    for i, val in enumerate(sorted_vals, start=1):
        cum += i * val
    return (2 * cum) / (n * total) - (n + 1) / n


def _burstiness(avg: float | None, std: float | None) -> float | None:
    if avg is None or std is None:
        return None
    denom = std + avg
    if denom == 0:
        return 0.0
    return (std - avg) / denom


def _trend(values: Sequence[float]) -> tuple[float | None, float | None]:
    n = len(values)
    if n < 2:
        return None, None
    mean_x = (n - 1) / 2
    mean_y = mean(values)
    var_x = sum((i - mean_x) ** 2 for i in range(n))
    if var_x == 0:
        return 0.0, 0.0
    cov = sum((i - mean_x) * (values[i] - mean_y) for i in range(n))
    slope = cov / var_x
    intercept = mean_y - slope * mean_x
    sst = sum((v - mean_y) ** 2 for v in values)
    if sst == 0:
        return slope, 0.0
    sse = sum((v - (slope * i + intercept)) ** 2 for i, v in enumerate(values))
    r2 = 1.0 - sse / sst if sst else 0.0
    return slope, r2


def _autocorr(values: Sequence[float], lag: int) -> float | None:
    if len(values) <= lag or lag <= 0:
        return None
    avg = mean(values)
    var = sum((v - avg) ** 2 for v in values)
    if var == 0:
        return 0.0
    cov = sum(
        (values[i] - avg) * (values[i + lag] - avg)
        for i in range(len(values) - lag)
    )
    return cov / var


def _rmssd(values: Sequence[float]) -> float | None:
    if len(values) < 2:
        return None
    diffs = [b - a for a, b in zip(values, values[1:])]
    if not diffs:
        return None
    return math.sqrt(mean([d * d for d in diffs]))


def _safe_cv(values: Sequence[float]) -> float | None:
    if len(values) < 2:
        return None
    avg = mean(values)
    if avg == 0:
        return 0.0
    return pstdev(values) / avg


def _ratio_at_or_below(values: Sequence[float], threshold: float) -> float | None:
    if not values:
        return None
    return sum(1 for value in values if value <= threshold) / len(values)


def _pause_count(values: Sequence[float], threshold: float) -> int:
    return sum(1 for value in values if value >= threshold)


def _overlong_hold_ratio(values: Sequence[float], cap: float, ratio: float = 0.98) -> float | None:
    if not values or cap <= 0:
        return None
    threshold = cap * ratio
    return sum(1 for value in values if value >= threshold) / len(values)


def _quantized_ratio(
    values: Sequence[float],
    steps_ms: Sequence[float],
    tolerance_ms: float,
) -> float | None:
    if len(values) < 2:
        return None
    ratios: list[float] = []
    for step in steps_ms:
        if step <= 0:
            continue
        snapped = 0
        for value in values:
            nearest = round(value / step) * step
            if abs(value - nearest) <= tolerance_ms:
                snapped += 1
        ratios.append(snapped / len(values))
    return max(ratios) if ratios else None


def _max_defined(*values: float | None) -> float | None:
    defined = [value for value in values if value is not None]
    return max(defined) if defined else None


def _zone_counts(zones: Sequence[int], config: KeyboardVectorConfig) -> dict[int, int]:
    counts = {zone: 0 for zone in config.zones}
    for zone in zones:
        if zone in counts:
            counts[zone] += 1
    return counts


def _zone_features(
    zones: Sequence[int],
    parsed: Sequence[dict],
    config: KeyboardVectorConfig,
) -> dict[str, float | None]:
    counts = _zone_counts(zones, config)
    total = sum(counts.values())
    zone_freqs = {
        zone: (count / total if total else 0.0) for zone, count in counts.items()
    }

    dwell_by_zone: dict[int, list[float]] = {zone: [] for zone in config.zones}
    flight_by_zone: dict[int, list[float]] = {zone: [] for zone in config.zones}
    for item in parsed:
        zone_id = item["zone_id"]
        if zone_id not in dwell_by_zone:
            continue
        if item["keyup"] is None:
            continue
        duration = item["keyup"] - item["keydown"]
        if duration < 0:
            continue
        dwell_by_zone[zone_id].append(min(duration, config.max_duration_ms))

    for prev, curr in zip(parsed, parsed[1:]):
        if prev["keyup"] is None or curr["keydown"] is None:
            continue
        duration = curr["keydown"] - prev["keyup"]
        if duration < 0:
            continue
        zone_id = prev["zone_id"]
        if zone_id not in flight_by_zone:
            continue
        flight_by_zone[zone_id].append(min(duration, config.max_duration_ms))

    features: dict[str, float | None] = {}
    for zone in config.zones:
        freq = zone_freqs.get(zone, 0.0)
        dwell_vals = dwell_by_zone[zone]
        flight_vals = flight_by_zone[zone]
        features[f"zone_{zone:02d}_freq"] = freq
        features[f"zone_{zone:02d}_dwell_mean_ms"] = mean(dwell_vals) if dwell_vals else None
        features[f"zone_{zone:02d}_flight_mean_ms"] = mean(flight_vals) if flight_vals else None
        features[f"zone_{zone:02d}_dwell_std_ms"] = (
            pstdev(dwell_vals) if len(dwell_vals) > 1 else None
        )
        features[f"zone_{zone:02d}_flight_std_ms"] = (
            pstdev(flight_vals) if len(flight_vals) > 1 else None
        )
        features[f"zone_{zone:02d}_dwell_cv"] = _safe_cv(dwell_vals)
        features[f"zone_{zone:02d}_flight_cv"] = _safe_cv(flight_vals)
        features[f"zone_{zone:02d}_dwell_median_ms"] = (
            median(dwell_vals) if dwell_vals else None
        )
        features[f"zone_{zone:02d}_flight_median_ms"] = (
            median(flight_vals) if flight_vals else None
        )
    return features


def _key_class_counts(
    key_classes: Sequence[str],
    config: KeyboardVectorConfig,
) -> dict[str, int]:
    counts = {key_class: 0 for key_class in config.key_classes}
    for key_class in key_classes:
        normalized = key_class if key_class in counts else "UNKNOWN"
        counts[normalized] = counts.get(normalized, 0) + 1
    return counts


def _key_class_features(
    key_classes: Sequence[str],
    config: KeyboardVectorConfig,
) -> dict[str, float]:
    counts = _key_class_counts(key_classes, config)
    total = sum(counts.values())
    features: dict[str, float] = {}
    for key_class in config.key_classes:
        freq = counts.get(key_class, 0) / total if total else 0.0
        features[f"keyclass_{key_class.lower()}_freq"] = freq
    return features


def _source_ratios(
    sources: Sequence[str],
    config: KeyboardVectorConfig,
) -> dict[str, float]:
    total = len(sources)
    counts = {source: 0 for source in config.input_sources}
    for source in sources:
        if source in counts:
            counts[source] += 1
    return {source: (counts[source] / total if total else 0.0) for source in counts}


def _zone_side_ratios(zones: Sequence[int]) -> dict[str, float]:
    left = sum(1 for zone in zones if zone in ZONE_LEFT)
    right = sum(1 for zone in zones if zone in ZONE_RIGHT)
    total = left + right
    return {
        "left": left / total if total else 0.0,
        "right": right / total if total else 0.0,
    }


def _zone_unknown_ratio(zones: Sequence[int]) -> float:
    if not zones:
        return 0.0
    unknown = sum(1 for zone in zones if zone <= 0)
    return unknown / len(zones)


def _entropy_from_counts(counts: Sequence[int]) -> float | None:
    total = sum(counts)
    if total == 0:
        return None
    probs = [count / total for count in counts if count]
    if not probs:
        return 0.0
    return -sum(p * math.log(p, 2) for p in probs)


def _zone_transition_entropy(zones: Sequence[int]) -> float | None:
    transitions: dict[tuple[int, int], int] = {}
    for prev, curr in zip(zones, zones[1:]):
        if prev <= 0 or curr <= 0:
            continue
        key = (prev, curr)
        transitions[key] = transitions.get(key, 0) + 1
    return _entropy_from_counts(list(transitions.values()))


def _max_repeated_pattern_count(parsed: Sequence[dict]) -> int:
    if len(parsed) < 2:
        return 0
    counts: dict[tuple[int, int, int], int] = {}
    for prev, curr in zip(parsed, parsed[1:]):
        if prev["keyup"] is None or curr["keydown"] is None:
            continue
        flight = curr["keydown"] - prev["keyup"]
        if flight < 0:
            continue
        bucket = int(flight // 10)
        key = (prev["zone_id"], curr["zone_id"], bucket)
        counts[key] = counts.get(key, 0) + 1
    return max(counts.values(), default=0)


def _same_finger_penalty_delta(parsed: Sequence[dict]) -> float | None:
    same_flights: list[float] = []
    diff_flights: list[float] = []
    for prev, curr in zip(parsed, parsed[1:]):
        if prev["keyup"] is None or curr["keydown"] is None:
            continue
        flight = curr["keydown"] - prev["keyup"]
        if flight < 0:
            continue
        if prev["zone_id"] == curr["zone_id"] and prev["zone_id"] != 0:
            same_flights.append(flight)
        else:
            diff_flights.append(flight)
    if not same_flights or not diff_flights:
        return None
    return (mean(same_flights) - mean(diff_flights)) / max(1.0, mean(diff_flights))


def _alternation_rate(zones: Sequence[int]) -> float | None:
    alternations = 0
    total = 0
    for prev, curr in zip(zones, zones[1:]):
        prev_side = _zone_side(prev)
        curr_side = _zone_side(curr)
        if prev_side is None or curr_side is None:
            continue
        total += 1
        if prev_side != curr_side:
            alternations += 1
    if total == 0:
        return None
    return alternations / total


def _zone_side(zone_id: int) -> str | None:
    if zone_id in ZONE_LEFT:
        return "left"
    if zone_id in ZONE_RIGHT:
        return "right"
    return None


def _zone_max_frequency(zones: Sequence[int]) -> float | None:
    if not zones:
        return None
    counts: dict[int, int] = {}
    for zone in zones:
        if zone <= 0:
            continue
        counts[zone] = counts.get(zone, 0) + 1
    if not counts:
        return None
    total = sum(counts.values())
    return max(counts.values()) / total


def _correction_rate(key_classes: Sequence[str]) -> float | None:
    if not key_classes:
        return None
    corrections = sum(1 for key in key_classes if key in {"BACKSPACE", "DELETE"})
    return corrections / len(key_classes)


def _key_class_rate(key_classes: Sequence[str], target: str) -> float | None:
    if not key_classes:
        return None
    hits = sum(1 for key in key_classes if key == target)
    return hits / len(key_classes)


def _correction_interval_cv(parsed: Sequence[dict]) -> float | None:
    correction_times = [
        item["keydown"]
        for item in parsed
        if item["key_class"] in {"BACKSPACE", "DELETE"} and item["keydown"] is not None
    ]
    if len(correction_times) < 3:
        return None
    intervals = [b - a for a, b in zip(correction_times, correction_times[1:]) if b - a >= 0]
    return _safe_cv(intervals)


def _flag_rate(flags: Sequence[int], flag_mask: int) -> float | None:
    if not flags:
        return None
    flagged = sum(1 for value in flags if value & flag_mask)
    return flagged / len(flags)


def _jitter_ratio(values: Sequence[float]) -> float | None:
    if not values:
        return None
    avg = mean(values)
    rmssd = _rmssd(values)
    if avg == 0 or rmssd is None:
        return None
    return rmssd / avg


def _ratio_of_means(numerator: Sequence[float], denominator: Sequence[float]) -> float | None:
    if not numerator or not denominator:
        return None
    num = mean(numerator)
    den = mean(denominator)
    if den == 0:
        return None
    return num / den


def _feature_order(config: KeyboardVectorConfig) -> list[str]:
    if config.vector_dim not in (128, 256):
        raise ValueError("vector_dim must be 128 or 256")
    if config.vector_dim == 128:
        return _feature_order_128(config)
    return _feature_order_256(config)


def _feature_order_256(config: KeyboardVectorConfig) -> list[str]:
    names: list[str] = []
    for series in ("dwell", "flight", "interkey", "keyup"):
        for suffix in SERIES_FEATURE_SUFFIXES:
            names.append(f"{series}_{suffix}")
    for zone in config.zones:
        names.append(f"zone_{zone:02d}_freq")
    for zone in config.zones:
        names.append(f"zone_{zone:02d}_dwell_mean_ms")
    for zone in config.zones:
        names.append(f"zone_{zone:02d}_flight_mean_ms")
    for zone in config.zones:
        names.append(f"zone_{zone:02d}_dwell_std_ms")
    for zone in config.zones:
        names.append(f"zone_{zone:02d}_flight_std_ms")
    for zone in config.zones:
        names.append(f"zone_{zone:02d}_dwell_cv")
    for zone in config.zones:
        names.append(f"zone_{zone:02d}_flight_cv")
    for zone in config.zones:
        names.append(f"zone_{zone:02d}_dwell_median_ms")
    for zone in config.zones:
        names.append(f"zone_{zone:02d}_flight_median_ms")
    for key_class in config.key_classes:
        names.append(f"keyclass_{key_class.lower()}_freq")
    names.extend(EXTRA_FEATURES)
    if len(names) != 256:
        raise ValueError(f"Expected 256 features, got {len(names)}")
    return names


def _feature_order_128(config: KeyboardVectorConfig) -> list[str]:
    names: list[str] = []
    for series in ("dwell", "flight", "interkey", "keyup"):
        for suffix in SERIES_FEATURE_SUFFIXES:
            names.append(f"{series}_{suffix}")
    for zone in config.zones:
        names.append(f"zone_{zone:02d}_freq")
    for zone in config.zones:
        names.append(f"zone_{zone:02d}_dwell_mean_ms")
    for key_class in config.key_classes[:10]:
        names.append(f"keyclass_{key_class.lower()}_freq")
    if len(names) != 128:
        raise ValueError(f"Expected 128 features, got {len(names)}")
    return names


def _quality(
    event_count: int,
    missing_keyup_ratio: float | None,
    composed_rate: float | None,
    min_events: int,
) -> dict:
    base = min(1.0, event_count / max(1, min_events * 2))
    if missing_keyup_ratio is not None and missing_keyup_ratio > 0.2:
        base *= 0.6
    if composed_rate is not None and composed_rate > 0.4:
        base *= 0.7
    return {
        "score": max(0.0, min(1.0, base)),
        "event_count": event_count,
        "missing_keyup_ratio": missing_keyup_ratio or 0.0,
        "composed_rate": composed_rate or 0.0,
    }
