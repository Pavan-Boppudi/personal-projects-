"""Rule-based device + network bot detection scoring."""

from __future__ import annotations

from dataclasses import dataclass, field
import math
from statistics import mean


@dataclass(frozen=True)
class DeviceNetworkBotConfig:
    """Thresholds and weights for device + network bot scoring."""

    min_events: int = 40
    untrusted_rate_max: float = 0.02
    renderer_software_list: tuple[str, ...] = (
        "swiftshader",
        "llvmpipe",
        "software rasterizer",
        "mesa",
    )
    missing_probes_max: int = 2
    device_churn_ip_10m: int = 5
    account_churn_ip_10m: int = 8
    drift_distance_high: float = 0.35
    drift_distance_med: float = 0.20
    timezone_geo_diff_hrs: float = 3.0
    rtt_mismatch_ms: float = 200.0
    rtt_mismatch_ratio: float = 3.0
    low_latency_rtt_ms: float = 40.0
    low_variance_cv: float = 0.05
    viewport_screen_ratio_max: float = 1.2
    low_entropy_device_hash_reuse: int = 3
    input_mismatch_ratio_min: float = 0.9
    headless_ua_tokens: tuple[str, ...] = (
        "headless",
        "phantomjs",
        "slimerjs",
        "puppeteer",
        "playwright",
        "selenium",
        "webdriver",
        "electron",
    )
    min_languages_count: int = 1
    mobile_screen_width_min: float = 1024.0
    mobile_pixel_ratio_max: float = 1.15
    resource_timing_min_count: int = 10
    resource_timing_zero_ms_max: float = 1.0
    score_threshold: float = 0.5
    score_scale: float = 0.15
    group_weights: dict[str, float] = field(
        default_factory=lambda: {
            "headless": 0.4,
            "cloud": 0.25,
            "network": 0.2,
            "drift": 0.15,
        }
    )


def score_device_network_bot(
    device_payload: dict | None,
    network_payload: dict | None,
    context: dict | None = None,
    capabilities: dict | None = None,
    input_summary: dict | None = None,
    untrusted_rate: float | None = None,
    config: DeviceNetworkBotConfig | None = None,
) -> dict:
    """Compute device + network bot score and rule flags."""

    if config is None:
        config = DeviceNetworkBotConfig()

    device_block = _resolve_device_block(device_payload)
    network_block = _resolve_network_block(network_payload)

    if not device_block and not network_block:
        return _empty_result("insufficient_data")

    device_signals = device_block.get("signals") if isinstance(device_block, dict) else {}
    network_signals = network_block.get("signals") if isinstance(network_block, dict) else {}
    missing_device = device_block.get("missing_signals") if isinstance(device_block, dict) else []
    missing_network = network_block.get("missing_signals") if isinstance(network_block, dict) else []

    user_agent = (
        _get_nested(device_signals, ("software", "user_agent"))
        or _get_nested(device_signals, ("navigator", "user_agent"))
        or _get_nested(context or {}, ("user_agent",))
        or ""
    )
    ua_platform = _get_nested(device_signals, ("software", "user_agent_data", "platform"))
    if ua_platform is None:
        ua_platform = _get_nested(context or {}, ("user_agent_data", "platform"))
    ua_os = _ua_os_family(user_agent)
    ua_ch_os = _ua_os_family(str(ua_platform or ""))
    ua_ch_mobile = _get_nested(device_signals, ("software", "user_agent_data", "mobile"))
    if ua_ch_mobile is None:
        ua_ch_mobile = _get_nested(context or {}, ("user_agent_data", "mobile"))

    webdriver_flag = bool(_get_nested(device_signals, ("software", "webdriver")))
    webgl_renderer = _extract_webgl_renderer(device_signals)
    plugins_length = _to_int(_get_nested(device_signals, ("software", "plugins_length")))
    mime_types_length = _to_int(_get_nested(device_signals, ("software", "mime_types_length")))
    missing_probe_count = _missing_probe_count(missing_device)
    ua_headless_token = _ua_contains_tokens(user_agent, config.headless_ua_tokens)
    platform_raw = (
        _get_nested(device_signals, ("software", "platform"))
        or _get_nested(device_signals, ("navigator", "platform"))
    )
    platform_os = _platform_os_family(str(platform_raw or ""))
    platform_mismatch = bool(platform_os and ua_os and platform_os != ua_os)
    language_primary = (
        _get_nested(device_signals, ("software", "language"))
        or _get_nested(device_signals, ("navigator", "language"))
    )
    languages = _get_nested(device_signals, ("software", "languages"))
    languages_count = _to_int(_get_nested(device_signals, ("navigator", "languages_count")))
    if isinstance(languages, list):
        languages_count = len(languages)
    languages_missing = (
        languages_count is not None and languages_count < config.min_languages_count
    ) or (language_primary is None or language_primary == "")
    language_mismatch = bool(
        language_primary
        and isinstance(languages, list)
        and language_primary not in languages
    )
    languages_inconsistent = languages_missing or language_mismatch

    combined_capabilities = capabilities or _get_nested(device_signals, ("capabilities",)) or {}
    storage_caps = _get_nested(combined_capabilities, ("storage",)) or {}
    storage_disabled = _storage_disabled(
        storage_caps.get("local_storage"),
        storage_caps.get("indexed_db"),
        storage_caps.get("cookies"),
    )
    graphics_caps = _get_nested(combined_capabilities, ("graphics",)) or {}
    audio_caps = _get_nested(combined_capabilities, ("audio",)) or {}
    graphics_disabled = _graphics_disabled(
        graphics_caps.get("webgl"), graphics_caps.get("canvas")
    )
    audio_disabled = _bool_is_disabled(audio_caps.get("web_audio"))

    connection_rtt = _to_float(_get_nested(network_signals, ("connection", "rtt_ms")))
    endpoint_rtt = _to_float(_get_nested(network_signals, ("endpoint_rtt_ms",)))
    rtt_mismatch = _rtt_mismatch(connection_rtt, endpoint_rtt, config)
    resource_timing_summary = _get_nested(network_signals, ("resource_timing_summary",))
    resource_timing_zeroed = _resource_timing_zeroed(
        resource_timing_summary,
        config.resource_timing_min_count,
        config.resource_timing_zero_ms_max,
    )

    screen_width = _to_float(_get_nested(device_signals, ("screen", "width")))
    screen_height = _to_float(_get_nested(device_signals, ("screen", "height")))
    viewport_width = _to_float(_get_nested(device_signals, ("screen", "viewport", "width")))
    viewport_height = _to_float(_get_nested(device_signals, ("screen", "viewport", "height")))
    pixel_ratio = _to_float(_get_nested(device_signals, ("screen", "pixel_ratio")))

    touch_points = _to_int(_get_nested(device_signals, ("navigator", "max_touch_points")))
    touch_capability = _get_nested(combined_capabilities, ("input", "touch"))
    touch_capable = bool(touch_points > 0 or touch_capability)

    input_touch_only, input_mouse_only = _resolve_input_modes(
        input_summary, config.input_mismatch_ratio_min
    )
    ua_mobile_mismatch = (
        isinstance(ua_ch_mobile, bool)
        and ua_ch_mobile != _ua_is_mobile(user_agent)
        and user_agent != ""
    )
    mobile_desktop_screen = _mobile_screen_mismatch(
        _ua_is_mobile(user_agent), screen_width, viewport_width, pixel_ratio, config
    )

    rule_flags: dict[str, dict] = {}

    _apply_rule(
        rule_flags,
        "BOT-01",
        "WebDriver Flag",
        float(webdriver_flag),
        1.0 if webdriver_flag else 0.0,
    )
    software_renderer = _is_software_renderer(webgl_renderer, config.renderer_software_list)
    _apply_rule(
        rule_flags,
        "BOT-02",
        "Software Renderer",
        1.0 if webgl_renderer and software_renderer else (0.0 if webgl_renderer else None),
        1.0 if software_renderer else 0.0,
    )
    ua_mismatch = bool(ua_os and ua_ch_os and ua_os != ua_ch_os)
    _apply_rule(
        rule_flags,
        "BOT-03",
        "UA vs UA-CH Mismatch",
        1.0 if ua_mismatch else 0.0,
        1.0 if ua_mismatch else 0.0,
    )
    _apply_rule(
        rule_flags,
        "BOT-04",
        "Missing Probes Combo",
        float(missing_probe_count) if missing_probe_count is not None else None,
        _score_high(missing_probe_count, float(config.missing_probes_max)),
    )
    _apply_rule(
        rule_flags,
        "BOT-05",
        "Untrusted Event Rate",
        untrusted_rate,
        _score_high(untrusted_rate, config.untrusted_rate_max),
    )
    plugin_low = (
        plugins_length == 0
        and mime_types_length == 0
        and _ua_is_desktop(user_agent)
        and user_agent != ""
    )
    _apply_rule(
        rule_flags,
        "BOT-06",
        "Plugin/MT Low Count",
        float(plugins_length) if plugins_length is not None else None,
        1.0 if plugin_low else 0.0,
    )
    _apply_rule(
        rule_flags,
        "BOT-21",
        "Headless UA Token",
        1.0 if ua_headless_token else 0.0,
        1.0 if ua_headless_token else 0.0,
    )
    _apply_rule(
        rule_flags,
        "BOT-22",
        "UA-CH Mobile Mismatch",
        1.0 if ua_mobile_mismatch else 0.0,
        1.0 if ua_mobile_mismatch else 0.0,
    )
    _apply_rule(
        rule_flags,
        "BOT-23",
        "Platform Mismatch",
        1.0 if platform_mismatch else 0.0,
        1.0 if platform_mismatch else 0.0,
    )
    _apply_rule(
        rule_flags,
        "BOT-24",
        "Locale/Languages Missing",
        float(languages_count) if languages_count is not None else None,
        1.0 if languages_inconsistent else 0.0,
    )
    _apply_rule(
        rule_flags,
        "BOT-25",
        "Storage APIs Disabled",
        _bool_value(storage_disabled),
        1.0 if storage_disabled else 0.0,
    )
    graphics_audio_disabled = (
        graphics_disabled and audio_disabled
        if graphics_disabled is not None and audio_disabled is not None
        else None
    )
    _apply_rule(
        rule_flags,
        "BOT-26",
        "Graphics/Audio Stack Disabled",
        _bool_value(graphics_audio_disabled),
        1.0 if graphics_audio_disabled else 0.0,
    )
    _apply_rule(rule_flags, "BOT-07", "Cloud ASN", None, 0.0)
    _apply_rule(rule_flags, "BOT-08", "IP Geo vs TZ Mismatch", None, 0.0)
    _apply_rule(rule_flags, "BOT-09", "Device Churn per IP", None, 0.0)
    _apply_rule(rule_flags, "BOT-10", "Account Churn per IP", None, 0.0)
    _apply_rule(rule_flags, "BOT-11", "Low-Entropy Device Reuse", None, 0.0)
    _apply_rule(
        rule_flags,
        "BOT-12",
        "RTT Mismatch",
        rtt_mismatch,
        rtt_mismatch or 0.0,
    )
    _apply_rule(rule_flags, "BOT-13", "Low-Latency Stability", None, 0.0)
    _apply_rule(rule_flags, "BOT-14", "IP/ASN Change In-Session", None, 0.0)
    _apply_rule(rule_flags, "BOT-15", "Device Drift High", None, 0.0)
    _apply_rule(rule_flags, "BOT-16", "Device Drift Medium", None, 0.0)
    screen_impossible = _screen_viewport_impossible(
        screen_width,
        screen_height,
        viewport_width,
        viewport_height,
        config.viewport_screen_ratio_max,
    )
    _apply_rule(
        rule_flags,
        "BOT-17",
        "Screen/Viewport Impossible",
        1.0 if screen_impossible else 0.0,
        1.0 if screen_impossible else 0.0,
    )
    mobile_no_touch = _ua_is_mobile(user_agent) and not touch_capable
    _apply_rule(
        rule_flags,
        "BOT-18",
        "Mobile UA + No Touch",
        float(touch_capable),
        1.0 if mobile_no_touch else 0.0,
    )
    desktop_touch_only = _ua_is_desktop(user_agent) and input_touch_only
    _apply_rule(
        rule_flags,
        "BOT-19",
        "Desktop UA + Touch-Only Inputs",
        1.0 if input_touch_only else 0.0,
        1.0 if desktop_touch_only else 0.0,
    )
    _apply_rule(
        rule_flags,
        "BOT-27",
        "Mobile UA + Desktop Screen",
        1.0 if mobile_desktop_screen else 0.0,
        1.0 if mobile_desktop_screen else 0.0,
    )
    _apply_rule(rule_flags, "BOT-20", "Network Profile Clone", None, 0.0)
    _apply_rule(
        rule_flags,
        "BOT-28",
        "Resource Timing Zeroed",
        1.0 if resource_timing_zeroed else 0.0,
        1.0 if resource_timing_zeroed else 0.0,
    )

    group_scores = _group_scores(rule_flags)
    score_raw = sum(
        group_scores[name] * config.group_weights.get(name, 0.0)
        for name in group_scores
    )
    bot_score = 100.0 * _sigmoid((score_raw - config.score_threshold) / config.score_scale)

    confidence = _confidence(
        device_block is not None,
        network_block is not None,
        missing_device,
        missing_network,
    )
    triggered_rules = [rule_id for rule_id, entry in rule_flags.items() if entry.get("flag")]

    components = {
        "user_agent": user_agent,
        "ua_os": ua_os,
        "ua_ch_os": ua_ch_os,
        "ua_ch_mobile": ua_ch_mobile,
        "ua_headless_token": ua_headless_token,
        "webdriver": webdriver_flag,
        "webgl_renderer": webgl_renderer,
        "platform_raw": platform_raw,
        "platform_os": platform_os,
        "language_primary": language_primary,
        "languages_count": languages_count,
        "language_mismatch": language_mismatch,
        "storage_disabled": storage_disabled,
        "graphics_disabled": graphics_disabled,
        "audio_disabled": audio_disabled,
        "missing_probe_count": missing_probe_count,
        "plugins_length": plugins_length,
        "mime_types_length": mime_types_length,
        "connection_rtt_ms": connection_rtt,
        "endpoint_rtt_ms": endpoint_rtt,
        "rtt_mismatch": rtt_mismatch,
        "resource_timing_summary": resource_timing_summary,
        "resource_timing_zeroed": resource_timing_zeroed,
        "screen_width": screen_width,
        "screen_height": screen_height,
        "viewport_width": viewport_width,
        "viewport_height": viewport_height,
        "pixel_ratio": pixel_ratio,
        "touch_capable": touch_capable,
        "input_touch_only": input_touch_only,
        "input_mouse_only": input_mouse_only,
        "missing_device_signals": missing_device,
        "missing_network_signals": missing_network,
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
            "rule_count": 0,
            "rules_triggered": 0,
            "triggered_rules": [],
        },
    }


def _resolve_device_block(payload: dict | None) -> dict | None:
    if not isinstance(payload, dict):
        return None
    if "signals" in payload:
        return payload
    telemetry = payload.get("telemetry")
    if isinstance(telemetry, dict) and isinstance(telemetry.get("device"), dict):
        return telemetry.get("device")
    return None


def _resolve_network_block(payload: dict | None) -> dict | None:
    if not isinstance(payload, dict):
        return None
    if "signals" in payload:
        return payload
    telemetry = payload.get("telemetry")
    if isinstance(telemetry, dict) and isinstance(telemetry.get("network"), dict):
        return telemetry.get("network")
    return None


def _get_nested(source: dict, path: tuple[str, ...]) -> object | None:
    current: object = source
    for key in path:
        if not isinstance(current, dict):
            return None
        current = current.get(key)
    return current


def _extract_webgl_renderer(signals: dict) -> str | None:
    renderer = _get_nested(signals, ("webgl", "unmasked_renderer"))
    if not renderer:
        renderer = _get_nested(signals, ("webgl", "renderer"))
    if renderer:
        return str(renderer)
    return None


def _missing_probe_count(missing_signals: object) -> int | None:
    if not isinstance(missing_signals, list):
        return None
    count = 0
    for entry in missing_signals:
        if not isinstance(entry, dict):
            continue
        name = str(entry.get("name") or "").lower()
        if name in {"webgl", "audio", "canvas"}:
            count += 1
    return count


def _is_software_renderer(renderer: str | None, allowlist: tuple[str, ...]) -> bool:
    if not renderer:
        return False
    text = renderer.lower()
    return any(value in text for value in allowlist)


def _ua_os_family(text: str) -> str | None:
    if not text:
        return None
    ua = text.lower()
    if "windows" in ua:
        return "windows"
    if "mac os x" in ua or "macintosh" in ua:
        return "mac"
    if "android" in ua:
        return "android"
    if "iphone" in ua or "ipad" in ua or "ipod" in ua:
        return "ios"
    if "cros" in ua:
        return "chromeos"
    if "linux" in ua:
        return "linux"
    return None


def _ua_is_mobile(text: str) -> bool:
    ua = text.lower()
    return any(token in ua for token in ("android", "iphone", "ipad", "ipod", "mobi"))


def _ua_is_desktop(text: str) -> bool:
    return bool(text and not _ua_is_mobile(text))


def _ua_contains_tokens(text: str, tokens: tuple[str, ...]) -> bool:
    if not text:
        return False
    ua = text.lower()
    return any(token in ua for token in tokens)


def _platform_os_family(text: str) -> str | None:
    if not text:
        return None
    value = text.lower()
    if "win" in value:
        return "windows"
    if "mac" in value:
        return "mac"
    if "android" in value:
        return "android"
    if "iphone" in value or "ipad" in value or "ipod" in value or "ios" in value:
        return "ios"
    if "cros" in value or "chrome" in value:
        return "chromeos"
    if "linux" in value:
        return "linux"
    return None


def _storage_disabled(
    local_storage: object, indexed_db: object, cookies: object
) -> bool | None:
    flags = [local_storage, indexed_db, cookies]
    known = [value for value in flags if isinstance(value, bool)]
    if len(known) < 2:
        return None
    return all(not value for value in known)


def _graphics_disabled(webgl: object, canvas: object) -> bool | None:
    if isinstance(webgl, bool) and isinstance(canvas, bool):
        return not webgl and not canvas
    return None


def _bool_is_disabled(value: object) -> bool | None:
    if isinstance(value, bool):
        return not value
    return None


def _resource_timing_zeroed(
    summary: object, min_count: int, max_ms: float
) -> bool:
    if not isinstance(summary, dict):
        return False
    count = summary.get("count")
    if not isinstance(count, (int, float)) or count < min_count:
        return False
    values = [
        summary.get("dns_ms_p50"),
        summary.get("connect_ms_p50"),
        summary.get("ttfb_ms_p50"),
        summary.get("response_ms_p50"),
    ]
    samples = [value for value in values if isinstance(value, (int, float))]
    if len(samples) < 3:
        return False
    return all(value <= max_ms for value in samples)


def _mobile_screen_mismatch(
    ua_mobile: bool,
    screen_width: float | None,
    viewport_width: float | None,
    pixel_ratio: float | None,
    config: DeviceNetworkBotConfig,
) -> bool:
    if not ua_mobile:
        return False
    width = max(
        screen_width or 0.0,
        viewport_width or 0.0,
    )
    if width < config.mobile_screen_width_min:
        return False
    if pixel_ratio is None:
        return True
    return pixel_ratio <= config.mobile_pixel_ratio_max


def _bool_value(value: bool | None) -> float | None:
    if value is None:
        return None
    return 1.0 if value else 0.0


def _rtt_mismatch(
    connection_rtt: float | None,
    endpoint_rtt: float | None,
    config: DeviceNetworkBotConfig,
) -> float | None:
    if connection_rtt is None or endpoint_rtt is None:
        return None
    diff = abs(endpoint_rtt - connection_rtt)
    ratio = max(endpoint_rtt, connection_rtt) / max(1.0, min(endpoint_rtt, connection_rtt))
    if diff <= config.rtt_mismatch_ms or ratio <= config.rtt_mismatch_ratio:
        return 0.0
    return min(1.0, diff / max(1.0, config.rtt_mismatch_ms))


def _screen_viewport_impossible(
    screen_width: float | None,
    screen_height: float | None,
    viewport_width: float | None,
    viewport_height: float | None,
    ratio_max: float,
) -> bool:
    if not screen_width or not screen_height or not viewport_width or not viewport_height:
        return False
    return (
        viewport_width > screen_width * ratio_max
        or viewport_height > screen_height * ratio_max
    )


def _resolve_input_modes(input_summary: dict | None, threshold: float) -> tuple[bool, bool]:
    if not input_summary:
        return False, False
    touch_rate = input_summary.get("touch_rate")
    mouse_rate = input_summary.get("mouse_rate")
    keyboard_events = input_summary.get("keyboard_event_count", 0)
    touch_only = (
        isinstance(touch_rate, (int, float))
        and touch_rate >= threshold
        and (mouse_rate or 0.0) <= (1.0 - threshold)
        and keyboard_events == 0
    )
    mouse_only = (
        isinstance(mouse_rate, (int, float))
        and mouse_rate >= threshold
        and (touch_rate or 0.0) <= (1.0 - threshold)
        and keyboard_events == 0
    )
    return touch_only, mouse_only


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
        "headless": [],
        "cloud": [],
        "network": [],
        "drift": [],
    }
    for rule_id, entry in rule_flags.items():
        score = float(entry.get("score", 0.0))
        if rule_id in {
            "BOT-01",
            "BOT-02",
            "BOT-03",
            "BOT-04",
            "BOT-05",
            "BOT-06",
            "BOT-21",
            "BOT-22",
            "BOT-23",
            "BOT-24",
            "BOT-25",
            "BOT-26",
        }:
            groups["headless"].append(score)
        elif rule_id in {"BOT-07", "BOT-08", "BOT-09", "BOT-10", "BOT-11"}:
            groups["cloud"].append(score)
        elif rule_id in {"BOT-12", "BOT-13", "BOT-14", "BOT-20", "BOT-28"}:
            groups["network"].append(score)
        else:
            groups["drift"].append(score)
    return {name: (mean(scores) if scores else 0.0) for name, scores in groups.items()}


def _sigmoid(value: float) -> float:
    return 1.0 / (1.0 + math.exp(-value))


def _confidence(
    has_device: bool,
    has_network: bool,
    missing_device: object,
    missing_network: object,
) -> float:
    if not has_device and not has_network:
        return 0.2
    base = 1.0
    if not has_device or not has_network:
        base *= 0.8
    missing_count = 0
    if isinstance(missing_device, list):
        missing_count += len(missing_device)
    if isinstance(missing_network, list):
        missing_count += len(missing_network)
    if missing_count > 3:
        base *= 0.7
    return max(0.0, min(1.0, base))


def _score_high(value: float | None, threshold: float) -> float:
    if value is None or threshold <= 0:
        return 0.0
    if value <= threshold:
        return 0.0
    return min(1.0, (value - threshold) / threshold)


def _to_int(value: object) -> int | None:
    try:
        if value is None:
            return None
        return int(value)
    except (TypeError, ValueError):
        return None


def _to_float(value: object) -> float | None:
    try:
        if value is None:
            return None
        return float(value)
    except (TypeError, ValueError):
        return None
