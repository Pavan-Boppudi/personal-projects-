"""Rule-based mouse/gesture bot detection scoring."""

from __future__ import annotations

from dataclasses import dataclass, field
import math
from statistics import mean, pstdev, pvariance
from typing import Sequence

MOUSE_CLICK_TYPES = {1, 2, 3, 4}
TOUCH_CLICK_TYPES = {5, 6, 7, 8}
CLICK_INTERVAL_TYPES = {1, 2, 3, 5, 6, 7}


@dataclass(frozen=True)
class MouseBotConfig:
    """Thresholds and weights for mouse/gesture bot scoring."""

    min_events: int = 100
    jerk_cv_min: float = 0.05
    jerk_cv_max: float = 2.0
    avg_velocity_cv_min: float = 0.08
    peak_avg_ratio_min: float = 1.1
    curvature_var_min: float = 0.0005
    straightness_mean_max: float = 0.98
    angle_repeat_ratio_max: float = 0.60
    teleport_speed_max: float = 5000.0
    interval_cv_min: float = 0.05
    click_interval_cv_min: float = 0.05
    double_click_std_max: float = 15.0
    scroll_delta_mode_ratio_max: float = 0.80
    duration_mode_ratio_max: float = 0.60
    path_length_mode_ratio_max: float = 0.60
    overshoot_rate_min: float = 0.10
    overshoot_min_ratio: float = 0.02
    overshoot_long_displacement_min: float = 120.0
    swipe_length_cv_min: float = 0.05
    pinch_scale_cv_min: float = 0.03
    pressure_var_min: float = 0.005
    untrusted_rate_max: float = 0.02
    sample_rate_max_hz: float = 240.0
    periodic_sampling_cv_max: float = 0.02
    micro_move_rate_min: float = 0.2
    moveless_click_ratio_max: float = 0.90
    gesture_repeat_count: int = 5
    input_mismatch_ratio_min: float = 0.9
    scroll_step_bin_px: float = 5.0
    duration_bin_ms: float = 16.0
    path_length_bin_px: float = 5.0
    gestures_per_second_max: float = 20.0
    score_threshold: float = 0.5
    score_scale: float = 0.15
    group_weights: dict[str, float] = field(
        default_factory=lambda: {
            "smoothness": 0.25,
            "geometry": 0.2,
            "timing": 0.25,
            "gesture": 0.15,
            "integrity": 0.15,
        }
    )


def score_mouse_bot(
    gestures: Sequence[Sequence[object]] | None,
    config: MouseBotConfig | None = None,
    metadata: dict | None = None,
) -> dict:
    """Compute mouse bot score and rule flags from gesture tuples."""

    if config is None:
        config = MouseBotConfig()

    if not gestures:
        return _empty_result("insufficient_data")

    parsed = [_parse_gesture(gesture) for gesture in gestures]
    parsed = [gesture for gesture in parsed if gesture]
    if not parsed:
        return _empty_result("invalid_payload")

    parsed.sort(key=lambda item: item["origin_ts"])
    total_events = len(parsed)

    if total_events < config.min_events:
        result = _empty_result("insufficient_data")
        result["components"]["event_count"] = total_events
        return result

    movement = _movement_gestures(parsed)
    durations = _values(movement, "duration_ms")
    path_lengths = _values(movement, "path_length")
    displacements = _values(movement, "displacement")
    straightness_values = _straightness_values(path_lengths, displacements)
    jerk_values = _values(movement, "peak_accel")
    curvature_values = _values(movement, "curvature_ratio")
    tremor_values = _values(movement, "tremor")
    origin_ts = _values(parsed, "origin_ts")
    peak_velocity = _values(movement, "peak_velocity")
    avg_velocity = _values(movement, "avg_velocity")

    jerk_cv = _safe_cv(jerk_values)
    avg_velocity_cv = _safe_cv(avg_velocity)
    peak_avg_ratio_mean = _peak_avg_ratio_mean(movement)
    curvature_var = _safe_variance(curvature_values)
    path_efficiency = _mean_defined(straightness_values)
    micro_move_rate = _micro_move_rate(movement)
    straightness_mean = path_efficiency
    angle_repeat_ratio = _mode_ratio(tremor_values, 0.05)
    duration_mode_ratio = _mode_ratio(durations, config.duration_bin_ms)
    path_length_mode_ratio = _mode_ratio(path_lengths, config.path_length_bin_px)
    overshoot_rate = _overshoot_rate(
        movement,
        config.overshoot_long_displacement_min,
        config.overshoot_min_ratio,
    )

    max_speed = max((value * 1000 for value in peak_velocity), default=None)
    teleport_jump = _has_teleport_jump(movement)

    interval_cv = _safe_cv(_intervals(origin_ts))
    click_intervals = _click_intervals(parsed)
    click_interval_cv = _safe_cv(click_intervals)
    double_click_std = _double_click_std(click_intervals)

    scroll_delta_mode_ratio = _scroll_step_mode_ratio(parsed, config.scroll_step_bin_px)
    scroll_interval_cv = _scroll_interval_cv(parsed)

    swipe_length_cv = _safe_cv(_swipe_lengths(parsed))
    click_only_ratio = _click_only_ratio(parsed)
    gesture_repeat_max = _max_gesture_repeat(parsed)
    touch_rate, mouse_rate = _input_source_rates(parsed)

    untrusted_rate = None
    sample_rate_hz = None
    input_profile = None
    gestures_per_second = None
    if metadata:
        untrusted_rate = metadata.get("untrusted_rate")
        sample_rate_hz = metadata.get("sample_rate_hz")
        gestures_per_second = metadata.get("gestures_per_second")
        input_profile = _infer_input_profile(metadata)
    if untrusted_rate is None:
        untrusted_rate = _untrusted_rate(parsed)
    if sample_rate_hz is None:
        sample_rate_hz = gestures_per_second

    rule_flags: dict[str, dict] = {}

    smooth_score = _score_low(jerk_cv, config.jerk_cv_min)
    curvature_score = _score_low(curvature_var, config.curvature_var_min)
    _apply_rule(
        rule_flags,
        "MBOT-01",
        "Overly Smooth Motion",
        _min_defined(jerk_cv, curvature_var),
        min(smooth_score, curvature_score),
    )
    jitter_score = min(
        _score_high(jerk_cv, config.jerk_cv_max),
        _score_low(path_efficiency, 0.30),
    )
    _apply_rule(
        rule_flags,
        "MBOT-02",
        "Overly Jittery Motion",
        jerk_cv,
        jitter_score,
    )
    _apply_rule(
        rule_flags,
        "MBOT-03",
        "Missing Micro-Corrections",
        micro_move_rate,
        _score_low(micro_move_rate, config.micro_move_rate_min),
    )
    _apply_rule(
        rule_flags,
        "MBOT-04",
        "Straight-Line Dominance",
        straightness_mean,
        _score_high(straightness_mean, config.straightness_mean_max),
    )
    _apply_rule(
        rule_flags,
        "MBOT-05",
        "Cornering Repetition",
        angle_repeat_ratio,
        _score_high(angle_repeat_ratio, config.angle_repeat_ratio_max),
    )
    teleport_score = 0.0
    if teleport_jump:
        teleport_score = 1.0
    else:
        teleport_score = _score_high(max_speed, config.teleport_speed_max)
    _apply_rule(
        rule_flags,
        "MBOT-06",
        "Teleporting Jumps",
        max_speed,
        teleport_score,
    )
    _apply_rule(
        rule_flags,
        "MBOT-07",
        "Uniform Intervals",
        interval_cv,
        _score_low(interval_cv, config.interval_cv_min),
    )
    _apply_rule(
        rule_flags,
        "MBOT-08",
        "Fixed Click Cadence",
        click_interval_cv,
        _score_low(click_interval_cv, config.click_interval_cv_min),
    )
    _apply_rule(
        rule_flags,
        "MBOT-09",
        "Fixed Double-Click Cadence",
        double_click_std,
        _score_low(double_click_std, config.double_click_std_max),
    )
    _apply_rule(
        rule_flags,
        "MBOT-10",
        "Scroll Step Regularity",
        scroll_delta_mode_ratio,
        _score_high(scroll_delta_mode_ratio, config.scroll_delta_mode_ratio_max),
    )
    _apply_rule(
        rule_flags,
        "MBOT-11",
        "Scroll Cadence Regularity",
        scroll_interval_cv,
        _score_low(scroll_interval_cv, config.interval_cv_min),
    )
    _apply_rule(
        rule_flags,
        "MBOT-12",
        "Identical Swipe Lengths",
        swipe_length_cv,
        _score_low(swipe_length_cv, config.swipe_length_cv_min),
    )
    _apply_rule(
        rule_flags,
        "MBOT-13",
        "Pinch Symmetry",
        None,
        0.0,
    )
    _apply_rule(
        rule_flags,
        "MBOT-14",
        "Pressure Flatline",
        None,
        0.0,
    )
    _apply_rule(
        rule_flags,
        "MBOT-15",
        "Untrusted Events",
        untrusted_rate,
        _score_high(untrusted_rate, config.untrusted_rate_max),
    )
    _apply_rule(
        rule_flags,
        "MBOT-16",
        "Sampling Too High",
        sample_rate_hz,
        _score_high(sample_rate_hz, config.sample_rate_max_hz),
    )
    _apply_rule(
        rule_flags,
        "MBOT-17",
        "Periodic Sampling",
        interval_cv,
        _score_low(interval_cv, config.periodic_sampling_cv_max),
    )
    _apply_rule(
        rule_flags,
        "MBOT-18",
        "Input Source Mismatch",
        _mismatch_value(input_profile, touch_rate, mouse_rate),
        _input_source_mismatch_score(
            input_profile,
            touch_rate,
            mouse_rate,
            config.input_mismatch_ratio_min,
        ),
    )
    _apply_rule(
        rule_flags,
        "MBOT-19",
        "Click-Only Dominance",
        click_only_ratio,
        _score_high(click_only_ratio, config.moveless_click_ratio_max),
    )
    _apply_rule(
        rule_flags,
        "MBOT-20",
        "Gesture Template Reuse",
        gesture_repeat_max,
        _score_high(gesture_repeat_max, float(config.gesture_repeat_count)),
    )
    _apply_rule(
        rule_flags,
        "MBOT-21",
        "Uniform Velocity",
        avg_velocity_cv,
        _score_low(avg_velocity_cv, config.avg_velocity_cv_min),
    )
    _apply_rule(
        rule_flags,
        "MBOT-22",
        "Flat Peak/Average Velocity Ratio",
        peak_avg_ratio_mean,
        _score_low(peak_avg_ratio_mean, config.peak_avg_ratio_min),
    )
    _apply_rule(
        rule_flags,
        "MBOT-23",
        "Duration Quantization",
        duration_mode_ratio,
        _score_high(duration_mode_ratio, config.duration_mode_ratio_max),
    )
    _apply_rule(
        rule_flags,
        "MBOT-24",
        "Path Length Quantization",
        path_length_mode_ratio,
        _score_high(path_length_mode_ratio, config.path_length_mode_ratio_max),
    )
    _apply_rule(
        rule_flags,
        "MBOT-25",
        "Overshoot Missing",
        overshoot_rate,
        _score_low(overshoot_rate, config.overshoot_rate_min),
    )
    _apply_rule(
        rule_flags,
        "MBOT-26",
        "Gesture Rate Too High",
        gestures_per_second,
        _score_high(gestures_per_second, config.gestures_per_second_max),
    )

    group_scores = _group_scores(rule_flags)
    score_raw = sum(
        group_scores[name] * config.group_weights.get(name, 0.0)
        for name in group_scores
    )
    bot_score = 100.0 * _sigmoid((score_raw - config.score_threshold) / config.score_scale)

    confidence = _confidence(total_events, click_only_ratio, config)
    triggered_rules = [rule_id for rule_id, entry in rule_flags.items() if entry.get("flag")]

    components = {
        "event_count": total_events,
        "jerk_cv": jerk_cv,
        "avg_velocity_cv": avg_velocity_cv,
        "peak_avg_ratio_mean": peak_avg_ratio_mean,
        "curvature_var": curvature_var,
        "path_efficiency": path_efficiency,
        "micro_move_rate": micro_move_rate,
        "straightness_mean": straightness_mean,
        "angle_repeat_ratio": angle_repeat_ratio,
        "duration_mode_ratio": duration_mode_ratio,
        "path_length_mode_ratio": path_length_mode_ratio,
        "overshoot_rate": overshoot_rate,
        "max_speed_px_s": max_speed,
        "teleport_jump": teleport_jump,
        "interval_cv": interval_cv,
        "click_interval_cv": click_interval_cv,
        "double_click_std": double_click_std,
        "scroll_delta_mode_ratio": scroll_delta_mode_ratio,
        "scroll_interval_cv": scroll_interval_cv,
        "swipe_length_cv": swipe_length_cv,
        "click_only_ratio": click_only_ratio,
        "gesture_repeat_max": gesture_repeat_max,
        "touch_rate": touch_rate,
        "mouse_rate": mouse_rate,
        "input_profile": input_profile,
        "untrusted_rate": untrusted_rate,
        "sample_rate_hz": sample_rate_hz,
        "gestures_per_second": gestures_per_second,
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


def _parse_gesture(gesture: Sequence[object]) -> dict | None:
    if isinstance(gesture, (list, tuple)) and len(gesture) >= 12:
        origin_ts = _to_float(gesture[0])
        duration_ms = _to_float(gesture[1])
        path_length = _to_float(gesture[2])
        displacement = _to_float(gesture[3])
        avg_velocity = _to_float(gesture[4])
        peak_velocity = _to_float(gesture[5])
        peak_accel = _to_float(gesture[6])
        jerk_energy = _to_float(gesture[7])
        curvature_ratio = _to_float(gesture[8])
        tremor = _to_float(gesture[9])
        overshoot = _to_float(gesture[10])
        click_type = _to_int(gesture[11])
        scroll_delta = _to_float(gesture[12]) if len(gesture) > 12 else None
        trusted = _to_bool(gesture[13]) if len(gesture) > 13 else None
        if origin_ts is None or duration_ms is None:
            return None
        return {
            "origin_ts": origin_ts,
            "duration_ms": duration_ms,
            "path_length": path_length or 0.0,
            "displacement": displacement or 0.0,
            "avg_velocity": avg_velocity or 0.0,
            "peak_velocity": peak_velocity or 0.0,
            "peak_accel": peak_accel or jerk_energy or 0.0,
            "curvature_ratio": curvature_ratio or 0.0,
            "tremor": tremor or 0.0,
            "overshoot": overshoot or 0.0,
            "click_type": click_type,
            "scroll_delta": scroll_delta,
            "trusted": trusted,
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
            "curvature_ratio": _to_float(gesture.get("curvature_ratio")) or 0.0,
            "tremor": _to_float(gesture.get("tremor")) or 0.0,
            "overshoot": _to_float(gesture.get("overshoot")) or 0.0,
            "click_type": _to_int(gesture.get("click_type")),
            "scroll_delta": _to_float(gesture.get("scroll_delta") or gesture.get("scrollDelta")),
            "trusted": _to_bool(gesture.get("trusted") or gesture.get("is_trusted")),
            "untrusted": _to_bool(gesture.get("untrusted")),
        }
    return None


def _values(parsed: Sequence[dict], key: str) -> list[float]:
    return [value for value in (item.get(key) for item in parsed) if isinstance(value, (int, float))]


def _movement_gestures(parsed: Sequence[dict]) -> list[dict]:
    return [
        item
        for item in parsed
        if item.get("click_type") != 4
        and ((item.get("path_length") or 0.0) > 0 or (item.get("displacement") or 0.0) > 0)
    ]


def _straightness_values(path_lengths: Sequence[float], displacements: Sequence[float]) -> list[float]:
    straightness: list[float] = []
    for path_length, displacement in zip(path_lengths, displacements):
        if path_length <= 0:
            continue
        straightness.append(displacement / path_length)
    return straightness


def _micro_move_rate(parsed: Sequence[dict]) -> float | None:
    if not parsed:
        return None
    micro_moves = 0
    total_duration = 0.0
    for item in parsed:
        duration = item.get("duration_ms") or 0.0
        total_duration += max(0.0, duration)
        if item.get("displacement", 0.0) < 5 and item.get("path_length", 0.0) < 8:
            micro_moves += 1
    if total_duration <= 0:
        return None
    return micro_moves / (total_duration / 1000.0)


def _mode_ratio(values: Sequence[float], bin_size: float) -> float | None:
    if len(values) < 2:
        return None
    bins: dict[int, int] = {}
    for value in values:
        bucket = int(value / bin_size) if bin_size > 0 else 0
        bins[bucket] = bins.get(bucket, 0) + 1
    total = sum(bins.values())
    if total == 0:
        return None
    return max(bins.values()) / total


def _has_teleport_jump(parsed: Sequence[dict]) -> bool:
    for item in parsed:
        duration = item.get("duration_ms") or 0.0
        displacement = item.get("displacement") or 0.0
        if duration < 5 and displacement > 100:
            return True
    return False


def _intervals(times: Sequence[float]) -> list[float]:
    if len(times) < 2:
        return []
    return [b - a for a, b in zip(times, times[1:]) if b - a >= 0]


def _click_intervals(parsed: Sequence[dict]) -> list[float]:
    click_times = [
        item["origin_ts"]
        for item in parsed
        if int(item.get("click_type") or 0) in CLICK_INTERVAL_TYPES
    ]
    return _intervals(click_times)


def _double_click_std(intervals: Sequence[float]) -> float | None:
    candidates = [interval for interval in intervals if interval <= 350]
    if len(candidates) < 2:
        return None
    return pstdev(candidates)


def _swipe_lengths(parsed: Sequence[dict]) -> list[float]:
    return [
        item.get("displacement", 0.0)
        for item in parsed
        if item.get("click_type", 0) == 8
    ]


def _click_only_ratio(parsed: Sequence[dict]) -> float | None:
    if not parsed:
        return None
    click_only = 0
    for item in parsed:
        click_type = int(item.get("click_type") or 0)
        if click_type != 0 and click_type != 4 and item.get("path_length", 0.0) < 8:
            click_only += 1
    return click_only / len(parsed)


def _scroll_delta_value(item: dict) -> float:
    delta = item.get("scroll_delta")
    if isinstance(delta, (int, float)) and delta > 0:
        return float(delta)
    displacement = item.get("displacement") or 0.0
    path_length = item.get("path_length") or 0.0
    return float(displacement or path_length or 0.0)


def _scroll_step_mode_ratio(parsed: Sequence[dict], bin_px: float) -> float | None:
    steps = [
        _scroll_delta_value(item)
        for item in parsed
        if item.get("click_type", 0) == 4
    ]
    steps = [value for value in steps if value and value > 0]
    if not steps:
        return None
    return _mode_ratio(steps, bin_px)


def _scroll_interval_cv(parsed: Sequence[dict]) -> float | None:
    times = [item["origin_ts"] for item in parsed if item.get("click_type", 0) == 4]
    return _safe_cv(_intervals(times))


def _peak_avg_ratio_mean(parsed: Sequence[dict]) -> float | None:
    ratios: list[float] = []
    for item in parsed:
        avg_velocity = item.get("avg_velocity") or 0.0
        peak_velocity = item.get("peak_velocity") or 0.0
        if avg_velocity > 0:
            ratios.append(peak_velocity / avg_velocity)
    if not ratios:
        return None
    return mean(ratios)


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


def _max_gesture_repeat(parsed: Sequence[dict]) -> int:
    counts: dict[tuple[int, int, int, int], int] = {}
    for item in parsed:
        duration_bucket = int((item.get("duration_ms") or 0.0) // 50)
        path_bucket = int((item.get("path_length") or 0.0) // 5)
        displacement_bucket = int((item.get("displacement") or 0.0) // 5)
        click_type = int(item.get("click_type") or 0)
        key = (duration_bucket, path_bucket, displacement_bucket, click_type)
        counts[key] = counts.get(key, 0) + 1
    return max(counts.values(), default=0)


def _input_source_rates(parsed: Sequence[dict]) -> tuple[float | None, float | None]:
    touch = 0
    mouse = 0
    for item in parsed:
        click_type = int(item.get("click_type") or 0)
        if click_type in TOUCH_CLICK_TYPES:
            touch += 1
        elif click_type in MOUSE_CLICK_TYPES:
            mouse += 1
    total = touch + mouse
    if total == 0:
        return None, None
    return touch / total, mouse / total


def _safe_cv(values: Sequence[float]) -> float | None:
    if len(values) < 2:
        return None
    avg = mean(values)
    if avg == 0:
        return 0.0
    return pstdev(values) / avg


def _safe_variance(values: Sequence[float]) -> float | None:
    if len(values) < 2:
        return None
    return pvariance(values)


def _mean_defined(values: Sequence[float]) -> float | None:
    if not values:
        return None
    return mean(values)


def _min_defined(*values: float | None) -> float | None:
    defined = [value for value in values if value is not None]
    return min(defined) if defined else None


def _infer_input_profile(metadata: dict) -> str | None:
    profile = metadata.get("input_profile")
    if isinstance(profile, str) and profile:
        return profile
    user_agent = str(metadata.get("user_agent") or "")
    if _ua_is_mobile(user_agent):
        return "mobile"
    capabilities = metadata.get("capabilities") or {}
    input_caps = capabilities.get("input") or {}
    if input_caps.get("touch") and not input_caps.get("keyboard"):
        return "mobile"
    if user_agent:
        return "desktop"
    return None


def _ua_is_mobile(user_agent: str) -> bool:
    ua = user_agent.lower()
    return any(token in ua for token in ("android", "iphone", "ipad", "ipod", "mobi"))


def _untrusted_rate(parsed: Sequence[dict]) -> float | None:
    trusted_values = [item.get("trusted") for item in parsed if isinstance(item.get("trusted"), bool)]
    if trusted_values:
        untrusted = sum(1 for value in trusted_values if not value)
        return untrusted / len(trusted_values)
    untrusted_values = [
        item.get("untrusted") for item in parsed if isinstance(item.get("untrusted"), bool)
    ]
    if untrusted_values:
        untrusted = sum(1 for value in untrusted_values if value)
        return untrusted / len(untrusted_values)
    return None


def _input_source_mismatch_score(
    input_profile: str | None,
    touch_rate: float | None,
    mouse_rate: float | None,
    threshold: float,
) -> float:
    if input_profile == "desktop" and touch_rate is not None and touch_rate >= threshold:
        return 1.0
    if input_profile == "mobile" and mouse_rate is not None and mouse_rate >= threshold:
        return 1.0
    return 0.0


def _mismatch_value(
    input_profile: str | None,
    touch_rate: float | None,
    mouse_rate: float | None,
) -> float | None:
    if input_profile == "desktop":
        return touch_rate
    if input_profile == "mobile":
        return mouse_rate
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


def _to_bool(value: object) -> bool | None:
    if isinstance(value, bool):
        return value
    if isinstance(value, (int, float)) and value in (0, 1):
        return bool(value)
    return None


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
        "smoothness": [],
        "geometry": [],
        "timing": [],
        "gesture": [],
        "integrity": [],
    }
    for rule_id, entry in rule_flags.items():
        score = float(entry.get("score", 0.0))
        if rule_id in {"MBOT-01", "MBOT-02", "MBOT-03", "MBOT-21", "MBOT-22"}:
            groups["smoothness"].append(score)
        elif rule_id in {"MBOT-04", "MBOT-05", "MBOT-06", "MBOT-24", "MBOT-25"}:
            groups["geometry"].append(score)
        elif rule_id in {
            "MBOT-07",
            "MBOT-08",
            "MBOT-09",
            "MBOT-10",
            "MBOT-11",
            "MBOT-17",
            "MBOT-19",
            "MBOT-23",
            "MBOT-26",
        }:
            groups["timing"].append(score)
        elif rule_id in {"MBOT-12", "MBOT-13", "MBOT-14", "MBOT-20"}:
            groups["gesture"].append(score)
        else:
            groups["integrity"].append(score)
    return {name: (mean(scores) if scores else 0.0) for name, scores in groups.items()}


def _sigmoid(value: float) -> float:
    return 1.0 / (1.0 + math.exp(-value))


def _confidence(event_count: int, click_only_ratio: float | None, config: MouseBotConfig) -> float:
    base = 1.0 if event_count >= config.min_events else 0.2
    if click_only_ratio is not None and click_only_ratio > config.moveless_click_ratio_max:
        base *= 0.5
    return max(0.0, min(1.0, base))
