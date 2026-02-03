"""Rule-based historical trust scoring."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timezone
import math

@dataclass(frozen=True)
class HistoricalTrustConfig:
    """Thresholds and weights for historical trust scoring."""

    min_history_days: int = 7
    min_sessions_trust: int = 3
    trust_ip_ttl_days: int = 30
    trust_device_ttl_days: int = 90
    trust_geo_radius_km: float = 80.0
    trust_asn_ttl_days: int = 60
    trust_tz_ttl_days: int = 90
    trust_ua_ttl_days: int = 45
    trust_hour_std_max: float = 3.0
    trust_tz_diff_hrs: float = 2.0
    trusted_ips_max: int = 10
    trusted_devices_max: int = 5
    new_ip_risk_bonus: int = 10
    new_device_risk_bonus: int = 15
    geo_leap_penalty: float = 0.1
    velocity_penalty: float = 0.1
    tz_drift_penalty: float = 0.05
    ua_jump_penalty: float = 0.05
    asn_switch_penalty: float = 0.05
    hour_outlier_penalty: float = 0.05
    device_drift_penalty: float = 0.1
    score_threshold: float = 0.5
    score_scale: float = 0.15
    group_weights: dict[str, float] = field(
        default_factory=lambda: {
            "device": 0.2,
            "ip": 0.15,
            "location": 0.15,
            "asn": 0.1,
            "network": 0.1,
            "timezone": 0.1,
            "ua": 0.1,
            "hour": 0.1,
        }
    )


def score_historical_trust(
    context: dict,
    history: dict[str, dict],
    config: HistoricalTrustConfig | None = None,
) -> dict:
    """Compute historical trust score and rule flags."""

    if config is None:
        config = HistoricalTrustConfig()

    if not context:
        return _empty_result("insufficient_data")

    now = _resolve_event_time(context)
    history_days = _history_age_days(history, now)
    history_ok = history_days is not None and history_days >= config.min_history_days

    device_id = context.get("device_id")
    ip = context.get("ip")
    asn = context.get("asn")
    isp = context.get("isp")
    timezone_name = context.get("timezone")
    user_agent = context.get("user_agent") or ""
    ua_family = context.get("ua_family") or _ua_family(user_agent)
    ua_major = context.get("ua_major") or _ua_major(user_agent)
    ua_platform = context.get("ua_ch_platform")
    network_fp = context.get("network_fingerprint")
    geo = context.get("geo") or {}
    geo_lat = _to_float(geo.get("lat"))
    geo_lon = _to_float(geo.get("lon"))

    devices_meta = history.get("device_ids", {})
    ips_meta = history.get("ips", {})
    asn_meta = history.get("asns", {})
    tz_meta = history.get("timezones", {})
    ua_meta = history.get("ua_families", {})
    network_meta = history.get("network_profiles", {})
    device_ip_meta = history.get("device_ip_pairs", {})
    device_asn_meta = history.get("device_asn_pairs", {})
    device_tz_meta = history.get("device_tz_pairs", {})
    device_ua_meta = history.get("device_ua_pairs", {})
    location_meta = history.get("locations", {})
    hour_meta = history.get("login_hours", {})
    geo_history = history.get("geo_history", {})
    asn_history = history.get("asn_history", {})
    ua_history = history.get("ua_history", {})
    isp_meta = history.get("isps", {})

    rule_flags: dict[str, dict] = {}

    known_device = _known_entry(
        devices_meta, device_id, config.trust_device_ttl_days, config.min_sessions_trust, now, history_ok
    )
    _apply_rule(rule_flags, "TRUST-01", "Known Device", device_id, 1.0 if known_device else 0.0)

    known_ip = _known_entry(
        ips_meta, ip, config.trust_ip_ttl_days, config.min_sessions_trust, now, history_ok
    )
    _apply_rule(rule_flags, "TRUST-02", "Known IP", ip, 1.0 if known_ip else 0.0)

    known_asn = _known_entry(
        asn_meta, asn, config.trust_asn_ttl_days, 1, now, history_ok
    )
    _apply_rule(rule_flags, "TRUST-03", "Known ASN", asn, 1.0 if known_asn else 0.0)

    known_location = _known_location(location_meta, geo_lat, geo_lon, config, now, history_ok)
    _apply_rule(rule_flags, "TRUST-04", "Known Location", _geo_value(geo_lat, geo_lon), 1.0 if known_location else 0.0)

    device_ip_pair = _pair_key(device_id, ip)
    known_device_ip = _known_entry(
        device_ip_meta, device_ip_pair, config.trust_ip_ttl_days, 1, now, history_ok
    )
    _apply_rule(rule_flags, "TRUST-05", "Known Device + IP Pair", device_ip_pair, 1.0 if known_device_ip else 0.0)

    device_asn_pair = _pair_key(device_id, asn)
    known_device_asn = _known_entry(
        device_asn_meta, device_asn_pair, config.trust_asn_ttl_days, 1, now, history_ok
    )
    _apply_rule(rule_flags, "TRUST-06", "Known Device + ASN Pair", device_asn_pair, 1.0 if known_device_asn else 0.0)

    stable_timezone = _stable_timezone(tz_meta, timezone_name, config, now, history_ok)
    _apply_rule(rule_flags, "TRUST-07", "Stable Timezone", timezone_name, 1.0 if stable_timezone else 0.0)

    new_device = device_id is not None and not _entry_exists(devices_meta, device_id)
    _apply_rule(rule_flags, "TRUST-08", "New Device", device_id, 1.0 if new_device else 0.0)

    new_ip = ip is not None and not _entry_exists(ips_meta, ip)
    _apply_rule(rule_flags, "TRUST-09", "New IP", ip, 1.0 if new_ip else 0.0)

    geo_leap, velocity = _geo_leap_and_velocity(geo_history, geo_lat, geo_lon, now)
    _apply_rule(rule_flags, "TRUST-10", "Geo Leap", _geo_value(geo_lat, geo_lon), 1.0 if geo_leap else 0.0)
    _apply_rule(rule_flags, "TRUST-11", "Velocity Check", _geo_value(geo_lat, geo_lon), 1.0 if velocity else 0.0)

    ip_cap_exceeded = _cap_exceeded(ips_meta, config.trusted_ips_max)
    _apply_rule(rule_flags, "TRUST-12", "Trusted IP Cap", None, 1.0 if ip_cap_exceeded else 0.0)

    device_cap_exceeded = _cap_exceeded(devices_meta, config.trusted_devices_max)
    _apply_rule(rule_flags, "TRUST-13", "Trusted Device Cap", None, 1.0 if device_cap_exceeded else 0.0)

    device_drift_score = _to_float(context.get("device_drift_score"))
    drift_flag = bool(device_drift_score is not None and device_drift_score > 0.35)
    _apply_rule(rule_flags, "TRUST-14", "Device Drift", device_drift_score, 1.0 if drift_flag else 0.0)

    known_network = _known_entry(network_meta, network_fp, config.trust_ip_ttl_days, 1, now, history_ok)
    _apply_rule(rule_flags, "TRUST-15", "Known Network Profile", network_fp, 1.0 if known_network else 0.0)

    known_timezone = _known_entry(
        tz_meta, timezone_name, config.trust_tz_ttl_days, config.min_sessions_trust, now, history_ok
    )
    _apply_rule(rule_flags, "TRUST-16", "Known Timezone", timezone_name, 1.0 if known_timezone else 0.0)

    tz_drift = _timezone_drift(tz_meta, timezone_name, config, now)
    _apply_rule(rule_flags, "TRUST-17", "Timezone Drift", timezone_name, 1.0 if tz_drift else 0.0)

    known_ua = _known_entry(
        ua_meta, ua_family, config.trust_ua_ttl_days, config.min_sessions_trust, now, history_ok
    )
    _apply_rule(rule_flags, "TRUST-18", "Known UA Family", ua_family, 1.0 if known_ua else 0.0)

    ua_jump = _ua_major_jump(ua_history, ua_major, now)
    _apply_rule(rule_flags, "TRUST-19", "UA Major Version Jump", ua_major, 1.0 if ua_jump else 0.0)

    hour_consistent = _login_hour_consistency(hour_meta, config)
    _apply_rule(rule_flags, "TRUST-20", "Login Hour Consistency", hour_meta.get("hour_std"), 1.0 if hour_consistent else 0.0)

    hour_outlier = _login_hour_outlier(hour_meta, now)
    _apply_rule(rule_flags, "TRUST-21", "Login Hour Outlier", now.hour, 1.0 if hour_outlier else 0.0)

    known_isp = _known_entry(isp_meta, isp, config.trust_asn_ttl_days, 1, now, history_ok)
    _apply_rule(rule_flags, "TRUST-22", "Known ISP/Carrier", isp, 1.0 if known_isp else 0.0)

    asn_switch = _asn_switch(asn_history, now)
    _apply_rule(rule_flags, "TRUST-23", "ASN Switch", asn, 1.0 if asn_switch else 0.0)

    device_tz_pair = _pair_key(device_id, timezone_name)
    known_device_tz = _known_entry(
        device_tz_meta, device_tz_pair, config.trust_tz_ttl_days, 1, now, history_ok
    )
    _apply_rule(rule_flags, "TRUST-24", "Known Device+TZ Pair", device_tz_pair, 1.0 if known_device_tz else 0.0)

    device_ua_pair = _pair_key(device_id, ua_family)
    known_device_ua = _known_entry(
        device_ua_meta, device_ua_pair, config.trust_ua_ttl_days, 1, now, history_ok
    )
    _apply_rule(rule_flags, "TRUST-25", "Known Device+UA Pair", device_ua_pair, 1.0 if known_device_ua else 0.0)

    group_scores = _group_scores(rule_flags)
    score_raw = sum(
        group_scores[name] * config.group_weights.get(name, 0.0)
        for name in group_scores
    )

    penalties = 0.0
    if new_device:
        penalties += config.new_device_risk_bonus / 100.0
    if new_ip:
        penalties += config.new_ip_risk_bonus / 100.0
    if geo_leap:
        penalties += config.geo_leap_penalty
    if velocity:
        penalties += config.velocity_penalty
    if tz_drift:
        penalties += config.tz_drift_penalty
    if ua_jump:
        penalties += config.ua_jump_penalty
    if asn_switch:
        penalties += config.asn_switch_penalty
    if hour_outlier:
        penalties += config.hour_outlier_penalty
    if drift_flag:
        penalties += config.device_drift_penalty

    trust_score = 100.0 * max(0.0, min(1.0, score_raw - penalties))

    confidence = _confidence(context, history_days, history_ok)
    triggered_rules = [rule_id for rule_id, entry in rule_flags.items() if entry.get("flag")]

    components = {
        "history_days": history_days,
        "history_ok": history_ok,
        "device_id": device_id,
        "ip": ip,
        "asn": asn,
        "timezone": timezone_name,
        "user_agent": user_agent,
        "ua_family": ua_family,
        "ua_major": ua_major,
        "ua_ch_platform": ua_platform,
        "network_fingerprint": network_fp,
        "geo": _geo_value(geo_lat, geo_lon),
        "group_scores": group_scores,
        "score_raw": score_raw,
        "risk_penalties": penalties,
        "rule_count": len(rule_flags),
        "rules_triggered": len(triggered_rules),
        "triggered_rules": triggered_rules,
    }

    return {
        "trust_score": trust_score,
        "confidence": confidence,
        "status": "ok",
        "rule_flags": rule_flags,
        "components": components,
    }


def _empty_result(status: str) -> dict:
    return {
        "trust_score": 0.0,
        "confidence": 0.2 if status == "insufficient_data" else 0.0,
        "status": status,
        "rule_flags": {},
        "components": {
            "rule_count": 0,
            "rules_triggered": 0,
            "triggered_rules": [],
        },
    }


def _resolve_event_time(context: dict) -> datetime:
    ts_ms = context.get("event_timestamp_ms")
    if isinstance(ts_ms, (int, float)) and ts_ms > 0:
        return datetime.fromtimestamp(ts_ms / 1000.0, tz=timezone.utc)
    return datetime.now(timezone.utc)


def _history_age_days(history: dict[str, dict], now: datetime) -> float | None:
    earliest: datetime | None = None
    for meta in history.values():
        items = _get_items(meta)
        for entry in items.values():
            if not isinstance(entry, dict):
                continue
            first_seen = _parse_iso(entry.get("first_seen"))
            if first_seen is None:
                continue
            if earliest is None or first_seen < earliest:
                earliest = first_seen
    if earliest is None:
        return None
    return (now - earliest).total_seconds() / 86400.0


def _known_entry(
    meta: dict,
    key: str | None,
    ttl_days: int,
    min_sessions: int,
    now: datetime,
    history_ok: bool,
) -> bool:
    if not key or not history_ok:
        return False
    entry = _get_items(meta).get(key)
    if not entry:
        return False
    total = _entry_total(entry)
    if total < min_sessions:
        return False
    last_seen = _parse_iso(entry.get("last_seen"))
    if not last_seen:
        return False
    return (now - last_seen).total_seconds() <= ttl_days * 86400


def _known_location(
    meta: dict,
    lat: float | None,
    lon: float | None,
    config: HistoricalTrustConfig,
    now: datetime,
    history_ok: bool,
) -> bool:
    if lat is None or lon is None or not history_ok:
        return False
    centroid = meta.get("centroid")
    if not isinstance(centroid, dict):
        return False
    cen_lat = _to_float(centroid.get("lat"))
    cen_lon = _to_float(centroid.get("lon"))
    count = centroid.get("count") or 0
    last_seen = _parse_iso(centroid.get("last_seen"))
    if cen_lat is None or cen_lon is None or count < config.min_sessions_trust:
        return False
    if last_seen and (now - last_seen).total_seconds() > config.trust_device_ttl_days * 86400:
        return False
    distance = _haversine_km(lat, lon, cen_lat, cen_lon)
    return distance <= config.trust_geo_radius_km


def _stable_timezone(
    meta: dict,
    timezone_name: str | None,
    config: HistoricalTrustConfig,
    now: datetime,
    history_ok: bool,
) -> bool:
    if not timezone_name or not history_ok:
        return False
    items = _get_items(meta)
    dominant = _dominant_key(items)
    if not dominant:
        return False
    if dominant != timezone_name:
        return False
    entry = items.get(dominant, {})
    return _entry_total(entry) >= config.min_sessions_trust


def _timezone_drift(
    meta: dict,
    timezone_name: str | None,
    config: HistoricalTrustConfig,
    now: datetime,
) -> bool:
    if not timezone_name:
        return False
    dominant = _dominant_key(_get_items(meta))
    if not dominant or dominant == timezone_name:
        return False
    current_offset = _tz_offset_hours(timezone_name, now)
    dominant_offset = _tz_offset_hours(dominant, now)
    if current_offset is None or dominant_offset is None:
        return False
    return abs(current_offset - dominant_offset) > config.trust_tz_diff_hrs


def _login_hour_consistency(meta: dict, config: HistoricalTrustConfig) -> bool:
    hour_std = _hour_std(meta)
    if hour_std is None:
        return False
    return hour_std <= config.trust_hour_std_max


def _login_hour_outlier(meta: dict, now: datetime) -> bool:
    hour_counts = meta.get("hour_counts")
    if not isinstance(hour_counts, list) or len(hour_counts) != 24:
        return False
    dominant = max(range(24), key=lambda idx: hour_counts[idx])
    if hour_counts[dominant] <= 0:
        return False
    diff = _hour_diff(now.hour, dominant)
    return diff > 6


def _ua_major_jump(meta: dict, current_major: int | None, now: datetime) -> bool:
    if current_major is None:
        return False
    entries = meta.get("entries")
    if not isinstance(entries, list):
        return False
    for entry in reversed(entries):
        ts = _parse_iso(entry.get("ts"))
        if not ts:
            continue
        if (now - ts).total_seconds() > 24 * 3600:
            break
        last_major = _to_int(entry.get("major"))
        if last_major is None:
            continue
        if abs(current_major - last_major) > 2:
            return True
        break
    return False


def _asn_switch(meta: dict, now: datetime) -> bool:
    entries = meta.get("entries")
    if not isinstance(entries, list):
        return False
    recent = []
    for entry in reversed(entries):
        ts = _parse_iso(entry.get("ts"))
        if not ts:
            continue
        if (now - ts).total_seconds() > 24 * 3600:
            break
        recent.append(entry.get("asn"))
        if len(recent) >= 3:
            break
    if len(recent) < 3:
        return False
    changes = sum(1 for prev, curr in zip(recent, recent[1:]) if prev != curr)
    return changes >= 2


def _geo_leap_and_velocity(
    meta: dict,
    lat: float | None,
    lon: float | None,
    now: datetime,
) -> tuple[bool, bool]:
    if lat is None or lon is None:
        return False, False
    entries = meta.get("entries")
    if not isinstance(entries, list) or not entries:
        return False, False
    last = entries[-1]
    last_lat = _to_float(last.get("lat"))
    last_lon = _to_float(last.get("lon"))
    last_ts = _parse_iso(last.get("ts"))
    if last_lat is None or last_lon is None or not last_ts:
        return False, False
    distance = _haversine_km(lat, lon, last_lat, last_lon)
    delta_hours = max(0.001, (now - last_ts).total_seconds() / 3600.0)
    speed = distance / delta_hours
    geo_leap = distance > 500 and delta_hours <= 1.0
    velocity = speed > 900
    return geo_leap, velocity


def _cap_exceeded(meta: dict, cap: int) -> bool:
    items = _get_items(meta)
    return len(items) > cap if cap > 0 else False


def _pair_key(a: str | None, b: str | None) -> str | None:
    if not a or not b:
        return None
    return f"{a}|{b}"


def _entry_exists(meta: dict, key: str) -> bool:
    return bool(_get_items(meta).get(key))


def _entry_total(entry: dict) -> int:
    if not isinstance(entry, dict):
        return 0
    if "seen" in entry and isinstance(entry.get("seen"), int):
        return int(entry.get("seen"))
    success = entry.get("success") or 0
    fail = entry.get("fail") or 0
    return int(success) + int(fail)


def _dominant_key(items: dict) -> str | None:
    if not items:
        return None
    best_key = None
    best_total = -1
    for key, entry in items.items():
        total = _entry_total(entry)
        if total > best_total:
            best_total = total
            best_key = key
    return best_key


def _geo_value(lat: float | None, lon: float | None) -> str | None:
    if lat is None or lon is None:
        return None
    return f"{lat:.5f},{lon:.5f}"


def _hour_std(meta: dict) -> float | None:
    hour_counts = meta.get("hour_counts")
    if not isinstance(hour_counts, list) or len(hour_counts) != 24:
        return None
    total = sum(hour_counts)
    if total <= 0:
        return None
    mean_hour = sum(idx * count for idx, count in enumerate(hour_counts)) / total
    variance = sum(count * ((idx - mean_hour) ** 2) for idx, count in enumerate(hour_counts)) / total
    return math.sqrt(variance)


def _hour_diff(a: int, b: int) -> int:
    diff = abs(a - b)
    return min(diff, 24 - diff)


def _get_items(meta: dict) -> dict:
    if not isinstance(meta, dict):
        return {}
    items = meta.get("items")
    if isinstance(items, dict):
        return items
    return meta if isinstance(meta, dict) else {}


def _parse_iso(value: object) -> datetime | None:
    if not value:
        return None
    if isinstance(value, datetime):
        return value
    try:
        return datetime.fromisoformat(str(value).replace("Z", "+00:00"))
    except ValueError:
        return None


def _tz_offset_hours(timezone_name: str, now: datetime) -> float | None:
    try:
        from zoneinfo import ZoneInfo

        tz = ZoneInfo(timezone_name)
        return now.astimezone(tz).utcoffset().total_seconds() / 3600.0  # type: ignore[union-attr]
    except Exception:
        return None


def _haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    radius = 6371.0
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2) ** 2
    return 2 * radius * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def _apply_rule(rule_flags: dict, rule_id: str, name: str, value: object, score: float) -> None:
    rule_flags[rule_id] = {
        "name": name,
        "value": value,
        "score": score,
        "flag": bool(score > 0),
    }


def _group_scores(rule_flags: dict) -> dict[str, float]:
    groups: dict[str, list[float]] = {
        "device": [],
        "ip": [],
        "location": [],
        "asn": [],
        "network": [],
        "timezone": [],
        "ua": [],
        "hour": [],
    }
    for rule_id, entry in rule_flags.items():
        score = float(entry.get("score", 0.0))
        if rule_id in {"TRUST-01", "TRUST-05", "TRUST-06", "TRUST-24", "TRUST-25"}:
            groups["device"].append(score)
        elif rule_id in {"TRUST-02"}:
            groups["ip"].append(score)
        elif rule_id in {"TRUST-04"}:
            groups["location"].append(score)
        elif rule_id in {"TRUST-03", "TRUST-22"}:
            groups["asn"].append(score)
        elif rule_id in {"TRUST-15"}:
            groups["network"].append(score)
        elif rule_id in {"TRUST-07", "TRUST-16"}:
            groups["timezone"].append(score)
        elif rule_id in {"TRUST-18"}:
            groups["ua"].append(score)
        elif rule_id in {"TRUST-20"}:
            groups["hour"].append(score)
    return {name: (sum(scores) / len(scores) if scores else 0.0) for name, scores in groups.items()}


def _confidence(context: dict, history_days: float | None, history_ok: bool) -> float:
    base = 1.0
    if not history_ok:
        base *= 0.5
    if not context.get("device_id"):
        base *= 0.8
    if not context.get("ip"):
        base *= 0.8
    if not context.get("geo"):
        base *= 0.9
    if history_days is None:
        base *= 0.7
    return max(0.1, min(1.0, base))


def _ua_family(user_agent: str) -> str | None:
    ua = user_agent.lower()
    if "edg/" in ua:
        return "edge"
    if "chrome/" in ua and "chromium" not in ua:
        return "chrome"
    if "firefox/" in ua:
        return "firefox"
    if "safari/" in ua and "chrome" not in ua:
        return "safari"
    if "opera" in ua or "opr/" in ua:
        return "opera"
    return None


def _ua_major(user_agent: str) -> int | None:
    ua = user_agent.lower()
    tokens = [("edg/", "edge"), ("chrome/", "chrome"), ("firefox/", "firefox"), ("version/", "safari")]
    for prefix, _ in tokens:
        if prefix in ua:
            try:
                version = ua.split(prefix, 1)[1].split(" ", 1)[0]
                return int(version.split(".")[0])
            except Exception:
                return None
    return None


def _to_float(value: object) -> float | None:
    try:
        if value is None:
            return None
        return float(value)
    except (TypeError, ValueError):
        return None


def _to_int(value: object) -> int | None:
    try:
        if value is None:
            return None
        return int(value)
    except (TypeError, ValueError):
        return None
