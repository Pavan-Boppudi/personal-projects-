"""Rule-based keyboard bot detection scoring."""

from __future__ import annotations

from dataclasses import dataclass, field
import math
from statistics import mean, pstdev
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


@dataclass(frozen=True)
class KeyboardBotConfig:
    """Thresholds and weights for keyboard bot scoring."""

    min_events: int = 20
    max_duration_ms: float = 5000.0
    min_dwell_ms: float = 8.0
    min_dwell_ratio_max: float = 0.3
    cv_min: float = 0.12
    cv_max: float = 1.6
    entropy_min: float = 0.25
    entropy_max: float = 0.95
    jitter_ratio_min: float = 0.05
    jitter_ratio_max: float = 1.5
    fft_peak_ratio: float = 0.35
    repeat_count: int = 6
    segment_cv_min: float = 0.12
    same_finger_penalty_min: float = 0.05
    alt_min: float = 0.12
    alt_max: float = 0.9
    zone_max_freq: float = 0.55
    correction_min: float = 0.01
    correction_cv_min: float = 0.12
    untrusted_max: float = 0.05
    repeat_max: float = 0.2
    keyup_missing_max: float = 0.2
    pause_threshold_ms: float = 500.0
    clock_drift_std_max: float = 50.0
    overlong_hold_ratio_max: float = 0.12
    overlap_ratio_max: float = 0.6
    negative_dwell_ratio_max: float = 0.05
    quantization_ratio_max: float = 0.65
    quantization_tolerance_ms: float = 1.0
    quantization_steps_ms: tuple[float, ...] = (10.0, 16.6667)
    consist_min: float = 0.2
    consist_max: float = 0.9
    consistency_cv_scale: float = 0.5
    score_threshold: float = 0.5
    score_scale: float = 0.15
    group_weights: dict[str, float] = field(
        default_factory=lambda: {
            "consistency": 0.25,
            "periodicity": 0.2,
            "biomechanics": 0.2,
            "errors": 0.15,
            "timing": 0.2,
        }
    )


def score_keyboard_bot(
    events: Sequence[Sequence[object]] | None,
    timing: Sequence[Sequence[object]] | None = None,
    config: KeyboardBotConfig | None = None,
) -> dict:
    """Compute keyboard bot score and rule flags from event tuples."""

    if config is None:
        config = KeyboardBotConfig()

    if not events:
        return _empty_result("insufficient_data")

    parsed = [_parse_event(event) for event in events]
    parsed = [event for event in parsed if event]
    if not parsed:
        return _empty_result("invalid_payload")

    parsed.sort(key=lambda item: item["keydown"])
    total_events = len(parsed)

    if total_events < config.min_events:
        result = _empty_result("insufficient_data")
        result["components"]["event_count"] = total_events
        return result

    keydown_times = [item["keydown"] for item in parsed]
    keyup_times = [item["keyup"] for item in parsed if item["keyup"] is not None]
    zones = [item["zone_id"] for item in parsed]
    key_classes = [item["key_class"] for item in parsed]
    flags = [item["flags"] for item in parsed]

    dwell_times, missing_keyup, negative_dwell = _compute_dwell_times(
        parsed, config.max_duration_ms
    )
    flight_times, overlap_count, flight_total = _compute_flight_times(
        parsed, config.max_duration_ms
    )
    interkey_times = _compute_interkey_times(parsed, config.max_duration_ms)

    dwell_cv = _safe_cv(dwell_times)
    flight_cv = _safe_cv(flight_times)
    dwell_entropy = _binned_entropy(dwell_times)
    flight_entropy = _binned_entropy(flight_times)
    interkey_rmssd = _rmssd(interkey_times)
    interkey_mean = mean(interkey_times) if interkey_times else None
    interkey_jitter_ratio = (
        interkey_rmssd / interkey_mean if interkey_mean and interkey_mean > 0 else None
    )

    periodicity_ratio = _dominant_bin_ratio(interkey_times)
    quantized_ratio = _quantized_ratio(
        interkey_times,
        config.quantization_steps_ms,
        config.quantization_tolerance_ms,
    )
    repeated_pattern_count = _max_repeated_pattern_count(parsed)
    segment_dwell_cv = _segment_cv(dwell_times)
    segment_flight_cv = _segment_cv(flight_times)
    segment_min_cv = _min_defined(segment_dwell_cv, segment_flight_cv)

    same_finger_delta = _same_finger_penalty_delta(parsed)
    alternation_rate = _alternation_rate(zones)
    zone_max_freq = _zone_max_frequency(zones)

    correction_rate = _correction_rate(key_classes)
    correction_cv = _correction_interval_cv(parsed)

    untrusted_rate = _flag_rate(flags, KEY_FLAGS["UNTRUSTED"])
    repeat_rate = _flag_rate(flags, KEY_FLAGS["REPEAT"])
    composed_rate = _flag_rate(flags, KEY_FLAGS["COMPOSED"])

    missing_keyup_ratio = missing_keyup / total_events if total_events else 1.0
    min_dwell_ratio = _ratio_at_or_below(dwell_times, config.min_dwell_ms)
    overlap_ratio = overlap_count / flight_total if flight_total else None
    dwell_valid_total = len(dwell_times) + negative_dwell
    negative_dwell_ratio = (
        negative_dwell / dwell_valid_total if dwell_valid_total else None
    )

    clock_drift_std = _clock_drift_std(parsed, timing)

    pause_count_500 = _pause_count(interkey_times, config.pause_threshold_ms)
    overlong_hold_ratio = _overlong_hold_ratio(dwell_times, config.max_duration_ms)

    consistency_index = _consistency_index(segment_dwell_cv, config.consistency_cv_scale)

    rule_flags: dict[str, dict] = {}

    _apply_rule(
        rule_flags,
        "KBOT-01",
        "Low Dwell CV",
        dwell_cv,
        _score_low(dwell_cv, config.cv_min),
    )
    _apply_rule(
        rule_flags,
        "KBOT-02",
        "High Dwell CV",
        dwell_cv,
        _score_high(dwell_cv, config.cv_max),
    )
    _apply_rule(
        rule_flags,
        "KBOT-03",
        "Low Flight CV",
        flight_cv,
        _score_low(flight_cv, config.cv_min),
    )
    _apply_rule(
        rule_flags,
        "KBOT-04",
        "High Flight CV",
        flight_cv,
        _score_high(flight_cv, config.cv_max),
    )
    _apply_rule(
        rule_flags,
        "KBOT-05",
        "Low Dwell Entropy",
        _min_defined(dwell_entropy, flight_entropy),
        _score_low(_min_defined(dwell_entropy, flight_entropy), config.entropy_min),
    )
    _apply_rule(
        rule_flags,
        "KBOT-06",
        "High Dwell Entropy",
        _max_defined(dwell_entropy, flight_entropy),
        _score_high(_max_defined(dwell_entropy, flight_entropy), config.entropy_max),
    )
    _apply_rule(
        rule_flags,
        "KBOT-07",
        "FFT Periodicity",
        periodicity_ratio,
        _score_high(periodicity_ratio, config.fft_peak_ratio),
    )
    _apply_rule(
        rule_flags,
        "KBOT-08",
        "Repeated Digraph Timing",
        repeated_pattern_count,
        _score_high(repeated_pattern_count, float(config.repeat_count)),
    )
    _apply_rule(
        rule_flags,
        "KBOT-09",
        "Fixed Cadence",
        segment_min_cv,
        _score_low(segment_min_cv, config.segment_cv_min),
    )
    _apply_rule(
        rule_flags,
        "KBOT-10",
        "Same-Finger Penalty Missing",
        same_finger_delta,
        _score_low(same_finger_delta, config.same_finger_penalty_min),
    )
    _apply_rule(
        rule_flags,
        "KBOT-11",
        "Alternation Extreme",
        alternation_rate,
        _score_outside_range(alternation_rate, config.alt_min, config.alt_max),
    )
    _apply_rule(
        rule_flags,
        "KBOT-12",
        "Zone Imbalance",
        zone_max_freq,
        _score_high(zone_max_freq, config.zone_max_freq),
    )
    _apply_rule(
        rule_flags,
        "KBOT-13",
        "Zero Corrections",
        correction_rate,
        _score_low(correction_rate, config.correction_min),
    )
    _apply_rule(
        rule_flags,
        "KBOT-14",
        "Perfect Correction Cadence",
        correction_cv,
        _score_low(correction_cv, config.correction_cv_min),
    )
    _apply_rule(
        rule_flags,
        "KBOT-15",
        "Untrusted Event Rate",
        untrusted_rate,
        _score_high(untrusted_rate, config.untrusted_max),
    )
    repeat_rule_score = 0.0
    if repeat_rate is not None and dwell_cv is not None:
        if repeat_rate > config.repeat_max and dwell_cv < config.cv_min:
            repeat_rule_score = min(1.0, (repeat_rate - config.repeat_max) / config.repeat_max)
    _apply_rule(
        rule_flags,
        "KBOT-16",
        "Repeat Rate Anomaly",
        repeat_rate,
        repeat_rule_score,
    )
    _apply_rule(
        rule_flags,
        "KBOT-17",
        "Clock Drift Inconsistency",
        clock_drift_std,
        _score_high(clock_drift_std, config.clock_drift_std_max),
    )
    _apply_rule(
        rule_flags,
        "KBOT-18",
        "Missing Keyup Ratio",
        missing_keyup_ratio,
        _score_high(missing_keyup_ratio, config.keyup_missing_max),
    )
    no_pause_score = 0.0
    if interkey_times:
        no_pause_score = 1.0 if pause_count_500 == 0 else 0.0
    _apply_rule(
        rule_flags,
        "KBOT-19",
        "No Micro-Pauses",
        pause_count_500,
        no_pause_score,
    )
    _apply_rule(
        rule_flags,
        "KBOT-20",
        "Session Consistency Extreme",
        consistency_index,
        _score_outside_range(consistency_index, config.consist_min, config.consist_max),
    )
    _apply_rule(
        rule_flags,
        "KBOT-21",
        "Inter-key Jitter Low",
        interkey_jitter_ratio,
        _score_low(interkey_jitter_ratio, config.jitter_ratio_min),
    )
    _apply_rule(
        rule_flags,
        "KBOT-22",
        "Inter-key Jitter High",
        interkey_jitter_ratio,
        _score_high(interkey_jitter_ratio, config.jitter_ratio_max),
    )
    _apply_rule(
        rule_flags,
        "KBOT-23",
        "Overlong Holds",
        overlong_hold_ratio,
        _score_high(overlong_hold_ratio, config.overlong_hold_ratio_max),
    )
    _apply_rule(
        rule_flags,
        "KBOT-24",
        "Quantized Timing Grid",
        quantized_ratio,
        _score_high(quantized_ratio, config.quantization_ratio_max),
    )
    _apply_rule(
        rule_flags,
        "KBOT-25",
        "Near-Zero Dwell Ratio",
        min_dwell_ratio,
        _score_high(min_dwell_ratio, config.min_dwell_ratio_max),
    )
    _apply_rule(
        rule_flags,
        "KBOT-26",
        "Overlap Ratio Extreme",
        overlap_ratio,
        _score_high(overlap_ratio, config.overlap_ratio_max),
    )
    _apply_rule(
        rule_flags,
        "KBOT-27",
        "Inverted Keyup Timing",
        negative_dwell_ratio,
        _score_high(negative_dwell_ratio, config.negative_dwell_ratio_max),
    )

    group_scores = _group_scores(rule_flags)
    score_raw = sum(
        group_scores[name] * config.group_weights.get(name, 0.0)
        for name in group_scores
    )
    bot_score = 100.0 * _sigmoid((score_raw - config.score_threshold) / config.score_scale)

    confidence = _confidence(total_events, missing_keyup_ratio, composed_rate, config)
    triggered_rules = [rule_id for rule_id, entry in rule_flags.items() if entry.get("flag")]

    components = {
        "event_count": total_events,
        "dwell_cv": dwell_cv,
        "flight_cv": flight_cv,
        "dwell_entropy": dwell_entropy,
        "flight_entropy": flight_entropy,
        "interkey_rmssd": interkey_rmssd,
        "interkey_jitter_ratio": interkey_jitter_ratio,
        "periodicity_ratio": periodicity_ratio,
        "quantized_ratio": quantized_ratio,
        "repeated_pattern_count": repeated_pattern_count,
        "segment_dwell_cv": segment_dwell_cv,
        "segment_flight_cv": segment_flight_cv,
        "same_finger_delta": same_finger_delta,
        "alternation_rate": alternation_rate,
        "zone_max_freq": zone_max_freq,
        "correction_rate": correction_rate,
        "correction_cv": correction_cv,
        "untrusted_rate": untrusted_rate,
        "repeat_rate": repeat_rate,
        "composed_rate": composed_rate,
        "missing_keyup_ratio": missing_keyup_ratio,
        "min_dwell_ratio": min_dwell_ratio,
        "overlap_ratio": overlap_ratio,
        "negative_dwell_ratio": negative_dwell_ratio,
        "clock_drift_std": clock_drift_std,
        "pause_count_500ms": pause_count_500,
        "overlong_hold_ratio": overlong_hold_ratio,
        "consistency_index": consistency_index,
        "group_scores": group_scores,
        "score_raw": score_raw,
        "rule_count": len(rule_flags),
        "rules_triggered": len(triggered_rules),
        "triggered_rules": triggered_rules,
    }

    return {
        "score": bot_score,
        "confidence": confidence,
        "status": "ok",
        "rule_flags": rule_flags,
        "components": components,
    }


def _empty_result(status: str) -> dict:
    return {
        "score": 0.0,
        "confidence": 0.2 if status == "insufficient_data" else 0.0,
        "status": status,
        "rule_flags": {},
        "components": {
            "event_count": 0,
            "rule_count": 0,
            "rules_triggered": 0,
            "triggered_rules": [],
        },
    }


def _parse_event(event: Sequence[object]) -> dict | None:
    if isinstance(event, (list, tuple)) and len(event) >= 6:
        try:
            zone_id = int(event[0]) if event[0] is not None else 0
        except (TypeError, ValueError):
            zone_id = 0
        key_class = str(event[2]) if len(event) > 2 and event[2] is not None else "UNKNOWN"
        origin = _to_float(event[3]) if len(event) > 3 else None
        keydown = _to_float(event[4])
        keyup = _to_float(event[5])
        flags = _to_int(event[8]) if len(event) > 8 else 0
        if keydown is None:
            return None
        return {
            "zone_id": zone_id,
            "key_class": key_class,
            "origin": origin,
            "keydown": keydown,
            "keyup": keyup,
            "flags": flags,
        }
    if isinstance(event, dict):
        keydown = _to_float(event.get("ts_keydown") or event.get("keydown_ts"))
        keyup = _to_float(event.get("ts_keyup") or event.get("keyup_ts"))
        origin = _to_float(event.get("ts_origin") or event.get("origin_ts"))
        zone_id = _to_int(event.get("zone_id"))
        key_class = str(event.get("key_class") or event.get("class") or "UNKNOWN")
        flags = _to_int(event.get("flags"))
        if keydown is None:
            return None
        return {
            "zone_id": zone_id,
            "key_class": key_class,
            "origin": origin,
            "keydown": keydown,
            "keyup": keyup,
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


def _overlong_hold_ratio(dwell_times: Sequence[float], cap: float, ratio: float = 0.98) -> float | None:
    if not dwell_times or cap <= 0:
        return None
    threshold = cap * ratio
    overlong = sum(1 for value in dwell_times if value >= threshold)
    return overlong / len(dwell_times) if dwell_times else None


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


def _safe_cv(values: Sequence[float]) -> float | None:
    if len(values) < 2:
        return None
    avg = mean(values)
    if avg == 0:
        return 0.0
    return pstdev(values) / avg


def _rmssd(values: Sequence[float]) -> float:
    if len(values) < 2:
        return 0.0
    diffs = [b - a for a, b in zip(values, values[1:])]
    if not diffs:
        return 0.0
    return math.sqrt(mean([d * d for d in diffs]))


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


def _dominant_bin_ratio(values: Sequence[float], bin_ms: float = 25.0) -> float | None:
    if len(values) < 2:
        return None
    max_val = max(values)
    bins = max(1, int(math.ceil(max_val / bin_ms)))
    counts = [0] * bins
    for value in values:
        idx = min(bins - 1, max(0, int(value / bin_ms)))
        counts[idx] += 1
    total = len(values)
    if total == 0:
        return 0.0
    return max(counts) / total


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


def _segment_cv(values: Sequence[float], segments: int = 3) -> float | None:
    if len(values) < segments:
        return None
    seg_size = len(values) // segments
    if seg_size == 0:
        return None
    means = []
    for idx in range(segments - 1):
        chunk = values[idx * seg_size : (idx + 1) * seg_size]
        if chunk:
            means.append(mean(chunk))
    last_chunk = values[(segments - 1) * seg_size :]
    if last_chunk:
        means.append(mean(last_chunk))
    return _safe_cv(means)


def _ratio_at_or_below(values: Sequence[float], threshold: float) -> float | None:
    if not values:
        return None
    return sum(1 for value in values if value <= threshold) / len(values)


def _min_defined(*values: float | None) -> float | None:
    defined = [value for value in values if value is not None]
    return min(defined) if defined else None


def _max_defined(*values: float | None) -> float | None:
    defined = [value for value in values if value is not None]
    return max(defined) if defined else None


def _max_repeated_pattern_count(parsed: Sequence[dict]) -> int:
    if len(parsed) < 2:
        return 0
    counts: dict[tuple[int, int, int], int] = {}
    for prev, curr in zip(parsed, parsed[1:]):
        zone_pair = (prev["zone_id"], curr["zone_id"])
        if prev["keyup"] is None or curr["keydown"] is None:
            continue
        flight = curr["keydown"] - prev["keyup"]
        if flight < 0:
            continue
        bucket = int(flight // 10)
        key = (zone_pair[0], zone_pair[1], bucket)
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


def _clock_drift_std(
    parsed: Sequence[dict],
    timing: Sequence[Sequence[object]] | None,
) -> float | None:
    if not timing:
        return None
    if not parsed:
        return None
    deltas: list[float] = []
    for entry in timing:
        if not isinstance(entry, (list, tuple)) or len(entry) < 4:
            continue
        perf = _to_float(entry[1])
        date_now = _to_float(entry[3])
        if perf is None or date_now is None:
            continue
        origin = _to_float(parsed[0].get("origin"))
        if origin is None:
            continue
        delta = (date_now - origin) - perf
        deltas.append(delta)
    if len(deltas) < 2:
        return None
    return pstdev(deltas)


def _pause_count(values: Sequence[float], threshold: float) -> int:
    return sum(1 for value in values if value >= threshold)


def _consistency_index(segment_cv: float | None, scale: float) -> float | None:
    if segment_cv is None or scale <= 0:
        return None
    return max(0.0, 1.0 - min(1.0, segment_cv / scale))


def _score_low(value: float | None, threshold: float) -> float:
    if value is None or threshold <= 0:
        return 0.0
    if value >= threshold:
        return 0.0
    return min(1.0, (threshold - value) / threshold)


def _score_high(value: float | None, threshold: float) -> float:
    if value is None or threshold <= 0:
        return 0.0
    if value <= threshold:
        return 0.0
    return min(1.0, (value - threshold) / threshold)


def _score_outside_range(value: float | None, min_val: float, max_val: float) -> float:
    if value is None:
        return 0.0
    if value < min_val:
        return _score_low(value, min_val)
    if value > max_val:
        return _score_high(value, max_val)
    return 0.0


def _apply_rule(
    rule_flags: dict, rule_id: str, name: str, value: float | None, score: float
) -> None:
    rule_flags[rule_id] = {
        "name": name,
        "value": value,
        "score": score,
        "flag": bool(score > 0),
    }


def _group_scores(rule_flags: dict) -> dict[str, float]:
    groups: dict[str, list[float]] = {
        "consistency": [],
        "periodicity": [],
        "biomechanics": [],
        "errors": [],
        "timing": [],
    }
    for rule_id, entry in rule_flags.items():
        score = float(entry.get("score", 0.0))
        if rule_id in {
            "KBOT-01",
            "KBOT-02",
            "KBOT-03",
            "KBOT-04",
            "KBOT-05",
            "KBOT-06",
            "KBOT-09",
            "KBOT-21",
            "KBOT-22",
            "KBOT-25",
        }:
            groups["consistency"].append(score)
        elif rule_id in {"KBOT-07", "KBOT-08", "KBOT-24"}:
            groups["periodicity"].append(score)
        elif rule_id in {"KBOT-10", "KBOT-11", "KBOT-12"}:
            groups["biomechanics"].append(score)
        elif rule_id in {"KBOT-13", "KBOT-14"}:
            groups["errors"].append(score)
        else:
            groups["timing"].append(score)
    return {name: (mean(scores) if scores else 0.0) for name, scores in groups.items()}


def _sigmoid(value: float) -> float:
    return 1.0 / (1.0 + math.exp(-value))


def _confidence(
    event_count: int,
    missing_keyup_ratio: float,
    composed_rate: float | None,
    config: KeyboardBotConfig,
) -> float:
    base = 1.0 if event_count >= config.min_events else 0.2
    if missing_keyup_ratio > config.keyup_missing_max:
        base *= 0.5
    if composed_rate is not None and composed_rate > 0.4:
        base *= 0.7
    return max(0.0, min(1.0, base))
