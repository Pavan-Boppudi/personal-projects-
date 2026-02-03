"""Historical trust scoring service layer."""

from __future__ import annotations

from datetime import datetime, timezone
import logging
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from ...db.models import HistoricalTrustScore, LocationAlpha, TelemetryBatch, UserMeta
from ._01_schemas import HistoricalTrustRequest
from ._03_scoring import HistoricalTrustConfig, score_historical_trust

logger = logging.getLogger(__name__)

META_KEYS = (
    "device_ids",
    "ips",
    "locations",
    "asns",
    "timezones",
    "ua_families",
    "network_profiles",
    "device_ip_pairs",
    "device_asn_pairs",
    "device_tz_pairs",
    "device_ua_pairs",
    "login_hours",
    "geo_history",
    "asn_history",
    "ua_history",
    "isps",
)


def evaluate_historical_trust(
    db: Session,
    payload: HistoricalTrustRequest,
    request_ip: str | None = None,
    *,
    update_history: bool = True,
    persist: bool = True,
    batches: list[TelemetryBatch] | None = None,
) -> dict:
    """Evaluate historical trust and persist the score."""

    config = HistoricalTrustConfig()
    now = _resolve_event_time(payload.event_timestamp_ms)

    batches = (
        batches
        if batches is not None
        else _load_batches(
            db,
            payload.session_id,
            payload.org_id,
            payload.workspace_id,
            payload.session_pulse,
        )
    )

    device_client_id = payload.device_id
    context: dict | None = None
    device_block = None
    network_block = None
    for batch in batches:
        device_client_id = device_client_id or batch.device_client_id
        batch_payload = batch.payload or {}
        batch_context = _extract_payload_context(batch_payload, "context")
        if batch_context and context is None:
            context = batch_context
        device_block = device_block or _extract_block(batch_payload, "device")
        network_block = network_block or _extract_block(batch_payload, "network")

    location_payload = _load_latest_location_alpha(
        db, device_client_id, payload.org_id, payload.workspace_id
    )

    ip_address = payload.ip or _extract_location_ip(location_payload) or request_ip
    geo = payload.geo.model_dump() if payload.geo else _extract_location_geo(location_payload)
    asn = payload.asn or _extract_asn(location_payload)
    isp = _extract_isp(location_payload)

    timezone_name = (
        payload.timezone
        or (context.get("timezone") if context else None)
        or _extract_device_timezone(device_block)
    )
    user_agent = (
        payload.user_agent
        or (context.get("user_agent") if context else None)
        or _extract_device_user_agent(device_block)
    )
    ua_platform = payload.ua_ch_platform or _extract_device_ua_platform(device_block)

    network_fingerprint = (
        payload.network_fingerprint
        or _extract_network_fingerprint(network_block)
    )

    session_context = {
        "session_id": payload.session_id,
        "device_id": device_client_id,
        "ip": ip_address,
        "asn": asn,
        "isp": isp,
        "timezone": timezone_name,
        "user_agent": user_agent,
        "ua_ch_platform": ua_platform,
        "network_fingerprint": network_fingerprint,
        "geo": geo,
        "event_timestamp_ms": payload.event_timestamp_ms,
    }

    history = _load_user_meta(db, payload)
    result = score_historical_trust(session_context, history, config)

    if persist:
        record = HistoricalTrustScore(
            session_id=payload.session_id,
            device_id=device_client_id,
            ip=ip_address,
            asn=asn,
            score=result["trust_score"],
            confidence=result["confidence"],
            rule_flags_json=result["rule_flags"],
            components_json=result["components"],
            org_id=payload.org_id,
            workspace_id=payload.workspace_id,
            user_id=payload.user_id,
        )
        db.add(record)

        if update_history:
            _update_user_meta(
                db,
                payload,
                config,
                now,
                device_client_id,
                ip_address,
                asn,
                isp,
                timezone_name,
                user_agent,
                network_fingerprint,
                geo,
            )

        db.commit()
        db.refresh(record)
        logger.info(
            "historical_trust stored id=%s session_id=%s pulse=%s trust_score=%.2f status=%s",
            record.id,
            payload.session_id,
            payload.session_pulse,
            float(result.get("trust_score", 0.0)),
            result.get("status"),
        )

    return result


def _load_batches(
    db: Session,
    session_id: str,
    org_id: str,
    workspace_id: str,
    session_pulse: int | None,
) -> list[TelemetryBatch]:
    query = select(TelemetryBatch).where(
        TelemetryBatch.session_id == session_id,
        TelemetryBatch.org_id == org_id,
        TelemetryBatch.workspace_id == workspace_id,
    )
    if session_pulse is not None:
        query = query.where(TelemetryBatch.session_pulse == session_pulse)
    return db.execute(query).scalars().all()


def _extract_block(payload: dict, key: str) -> dict | None:
    telemetry = payload.get("telemetry") if isinstance(payload, dict) else None
    if isinstance(telemetry, dict) and isinstance(telemetry.get(key), dict):
        return telemetry.get(key)
    if isinstance(payload, dict) and isinstance(payload.get(key), dict):
        return payload.get(key)
    return None


def _extract_payload_context(payload: dict, key: str) -> dict | None:
    if not isinstance(payload, dict):
        return None
    value = payload.get(key)
    return value if isinstance(value, dict) else None


def _load_latest_location_alpha(
    db: Session,
    device_client_id: str | None,
    org_id: str,
    workspace_id: str,
) -> dict | None:
    if not device_client_id:
        return None
    record = (
        db.execute(
            select(LocationAlpha)
            .where(
                LocationAlpha.device_client_id == device_client_id,
                LocationAlpha.org_id == org_id,
                LocationAlpha.workspace_id == workspace_id,
            )
            .order_by(desc(LocationAlpha.created_at))
        )
        .scalars()
        .first()
    )
    return record.location_alpha_payload if record else None


def _extract_location_ip(payload: dict | None) -> str | None:
    block = _extract_location_block(payload)
    ip = block.get("location_ip", {}).get("address") if block else None
    return str(ip) if ip else None


def _extract_location_geo(payload: dict | None) -> dict:
    block = _extract_location_block(payload)
    if not block:
        return {}
    extracted = block.get("location_extracted") or {}
    coords = extracted.get("coords") or {}
    if coords.get("latitude") is not None and coords.get("longitude") is not None:
        return {
            "lat": coords.get("latitude"),
            "lon": coords.get("longitude"),
            "accuracy": coords.get("accuracy"),
        }
    geo = block.get("location_ip", {}).get("geo") or {}
    if geo.get("latitude") is not None and geo.get("longitude") is not None:
        return {
            "lat": geo.get("latitude"),
            "lon": geo.get("longitude"),
        }
    return {}


def _extract_asn(payload: dict | None) -> str | None:
    geo = _extract_location_geo_payload(payload)
    if not geo:
        return None
    for key in ("asn", "asn_org", "organization", "org", "isp", "carrier"):
        value = geo.get(key)
        if value:
            return str(value)
    return None


def _extract_isp(payload: dict | None) -> str | None:
    geo = _extract_location_geo_payload(payload)
    if not geo:
        return None
    for key in ("isp", "org", "organization", "carrier"):
        value = geo.get(key)
        if value:
            return str(value)
    return None


def _extract_location_geo_payload(payload: dict | None) -> dict:
    block = _extract_location_block(payload)
    if not block:
        return {}
    return block.get("location_ip", {}).get("geo") or {}


def _extract_location_block(payload: dict | None) -> dict | None:
    if not isinstance(payload, dict):
        return None
    telemetry = payload.get("telemetry") or {}
    location = telemetry.get("location")
    return location if isinstance(location, dict) else None


def _extract_device_timezone(block: dict | None) -> str | None:
    if not isinstance(block, dict):
        return None
    signals = block.get("signals") or {}
    timezone = signals.get("timezone") or {}
    return timezone.get("iana")


def _extract_device_user_agent(block: dict | None) -> str | None:
    if not isinstance(block, dict):
        return None
    signals = block.get("signals") or {}
    software = signals.get("software") or {}
    return software.get("user_agent")


def _extract_device_ua_platform(block: dict | None) -> str | None:
    if not isinstance(block, dict):
        return None
    signals = block.get("signals") or {}
    software = signals.get("software") or {}
    ua_data = software.get("user_agent_data") or {}
    return ua_data.get("platform")


def _extract_network_fingerprint(block: dict | None) -> str | None:
    if not isinstance(block, dict):
        return None
    fingerprint = block.get("fingerprint_id")
    if fingerprint:
        return str(fingerprint)
    signals = block.get("signals") or {}
    connection = signals.get("connection") or {}
    if not isinstance(connection, dict):
        return None
    parts = [
        connection.get("type"),
        connection.get("effective_type"),
        connection.get("downlink_mbps"),
        connection.get("rtt_ms"),
        connection.get("save_data"),
    ]
    if not any(part is not None for part in parts):
        return None
    return "|".join(str(part) for part in parts)


def _resolve_event_time(timestamp_ms: int | None) -> datetime:
    if isinstance(timestamp_ms, (int, float)) and timestamp_ms > 0:
        return datetime.fromtimestamp(timestamp_ms / 1000.0, tz=timezone.utc)
    return datetime.now(timezone.utc)


def _load_user_meta(db: Session, payload: HistoricalTrustRequest) -> dict[str, dict]:
    records = db.execute(
        select(UserMeta).where(
            UserMeta.org_id == payload.org_id,
            UserMeta.workspace_id == payload.workspace_id,
            UserMeta.user_id == payload.user_id,
            UserMeta.meta_key.in_(META_KEYS),
        )
    ).scalars().all()
    return {record.meta_key: (record.meta_value or {}) for record in records}


def _update_user_meta(
    db: Session,
    payload: HistoricalTrustRequest,
    config: HistoricalTrustConfig,
    now: datetime,
    device_id: str | None,
    ip: str | None,
    asn: str | None,
    isp: str | None,
    timezone_name: str | None,
    user_agent: str | None,
    network_fp: str | None,
    geo: dict,
) -> None:
    outcome = payload.outcome or "unknown"
    records = db.execute(
        select(UserMeta).where(
            UserMeta.org_id == payload.org_id,
            UserMeta.workspace_id == payload.workspace_id,
            UserMeta.user_id == payload.user_id,
            UserMeta.meta_key.in_(META_KEYS),
        )
    ).scalars().all()
    record_map = {record.meta_key: record for record in records}

    ua_family, ua_major = _parse_user_agent(user_agent or "")

    if device_id:
        _update_map_meta(
            db, record_map, payload, "device_ids", device_id, now, outcome, cap=config.trusted_devices_max
        )
    if ip:
        _update_map_meta(
            db, record_map, payload, "ips", ip, now, outcome, cap=config.trusted_ips_max
        )
    if asn:
        _update_map_meta(db, record_map, payload, "asns", asn, now, outcome)
    if isp:
        _update_map_meta(db, record_map, payload, "isps", isp, now, outcome)
    if timezone_name:
        _update_map_meta(db, record_map, payload, "timezones", timezone_name, now, outcome)
    if ua_family:
        _update_map_meta(db, record_map, payload, "ua_families", ua_family, now, outcome)
    if network_fp:
        _update_map_meta(db, record_map, payload, "network_profiles", network_fp, now, outcome)

    if device_id and ip:
        _update_map_meta(db, record_map, payload, "device_ip_pairs", f"{device_id}|{ip}", now, outcome)
    if device_id and asn:
        _update_map_meta(db, record_map, payload, "device_asn_pairs", f"{device_id}|{asn}", now, outcome)
    if device_id and timezone_name:
        _update_map_meta(db, record_map, payload, "device_tz_pairs", f"{device_id}|{timezone_name}", now, outcome)
    if device_id and ua_family:
        _update_map_meta(db, record_map, payload, "device_ua_pairs", f"{device_id}|{ua_family}", now, outcome)

    if geo and geo.get("lat") is not None and geo.get("lon") is not None:
        _update_location_meta(db, record_map, payload, now, outcome, geo)
        _update_geo_history(db, record_map, payload, now, geo)

    _update_login_hours(db, record_map, payload, now)
    if asn:
        _update_recent_history(db, record_map, payload, "asn_history", {"asn": asn}, now)
    if ua_major is not None:
        _update_recent_history(
            db,
            record_map,
            payload,
            "ua_history",
            {"major": ua_major, "family": ua_family},
            now,
        )


def _update_map_meta(
    db: Session,
    record_map: dict,
    payload: HistoricalTrustRequest,
    meta_key: str,
    item_key: str,
    now: datetime,
    outcome: str,
    cap: int | None = None,
) -> None:
    record = record_map.get(meta_key)
    meta_value = record.meta_value if record else {}
    items = meta_value.get("items") if isinstance(meta_value.get("items"), dict) else {}
    entry = items.get(item_key, {})
    entry["seen"] = int(entry.get("seen", 0)) + 1
    entry.setdefault("first_seen", now.isoformat())
    entry["last_seen"] = now.isoformat()
    if outcome == "success":
        entry["success"] = int(entry.get("success", 0)) + 1
        entry["last_success"] = now.isoformat()
    elif outcome == "fail":
        entry["fail"] = int(entry.get("fail", 0)) + 1
        entry["last_fail"] = now.isoformat()
    items[item_key] = entry
    meta_value["items"] = items
    meta_value["updated_at"] = now.isoformat()

    if cap and len(items) > cap:
        oldest_key = min(
            items,
            key=lambda key: _parse_iso(items[key].get("last_seen")) or now,
        )
        items.pop(oldest_key, None)

    if record:
        record.meta_value = meta_value
    else:
        record = UserMeta(
            org_id=payload.org_id,
            workspace_id=payload.workspace_id,
            user_id=payload.user_id,
            meta_key=meta_key,
            meta_value=meta_value,
        )
        db.add(record)
        record_map[meta_key] = record


def _update_location_meta(
    db: Session,
    record_map: dict,
    payload: HistoricalTrustRequest,
    now: datetime,
    outcome: str,
    geo: dict,
) -> None:
    record = record_map.get("locations")
    meta_value = record.meta_value if record else {}
    items = meta_value.get("items") if isinstance(meta_value.get("items"), dict) else {}
    key = _location_key(geo)
    entry = items.get(key, {})
    entry["seen"] = int(entry.get("seen", 0)) + 1
    entry.setdefault("first_seen", now.isoformat())
    entry["last_seen"] = now.isoformat()
    entry["lat"] = geo.get("lat")
    entry["lon"] = geo.get("lon")
    if outcome == "success":
        entry["success"] = int(entry.get("success", 0)) + 1
        entry["last_success"] = now.isoformat()
    elif outcome == "fail":
        entry["fail"] = int(entry.get("fail", 0)) + 1
        entry["last_fail"] = now.isoformat()
    items[key] = entry
    meta_value["items"] = items

    if outcome != "fail":
        meta_value["centroid"] = _update_centroid(meta_value.get("centroid"), geo, now)

    meta_value["updated_at"] = now.isoformat()

    if record:
        record.meta_value = meta_value
    else:
        record = UserMeta(
            org_id=payload.org_id,
            workspace_id=payload.workspace_id,
            user_id=payload.user_id,
            meta_key="locations",
            meta_value=meta_value,
        )
        db.add(record)
        record_map["locations"] = record


def _update_geo_history(
    db: Session,
    record_map: dict,
    payload: HistoricalTrustRequest,
    now: datetime,
    geo: dict,
) -> None:
    record = record_map.get("geo_history")
    meta_value = record.meta_value if record else {}
    entries = meta_value.get("entries") if isinstance(meta_value.get("entries"), list) else []
    entries.append(
        {
            "lat": geo.get("lat"),
            "lon": geo.get("lon"),
            "ts": now.isoformat(),
        }
    )
    meta_value["entries"] = entries[-5:]
    meta_value["updated_at"] = now.isoformat()
    if record:
        record.meta_value = meta_value
    else:
        record = UserMeta(
            org_id=payload.org_id,
            workspace_id=payload.workspace_id,
            user_id=payload.user_id,
            meta_key="geo_history",
            meta_value=meta_value,
        )
        db.add(record)
        record_map["geo_history"] = record


def _update_recent_history(
    db: Session,
    record_map: dict,
    payload: HistoricalTrustRequest,
    meta_key: str,
    entry: dict,
    now: datetime,
) -> None:
    record = record_map.get(meta_key)
    meta_value = record.meta_value if record else {}
    entries = meta_value.get("entries") if isinstance(meta_value.get("entries"), list) else []
    entries.append({**entry, "ts": now.isoformat()})
    meta_value["entries"] = entries[-10:]
    meta_value["updated_at"] = now.isoformat()
    if record:
        record.meta_value = meta_value
    else:
        record = UserMeta(
            org_id=payload.org_id,
            workspace_id=payload.workspace_id,
            user_id=payload.user_id,
            meta_key=meta_key,
            meta_value=meta_value,
        )
        db.add(record)
        record_map[meta_key] = record


def _update_login_hours(
    db: Session,
    record_map: dict,
    payload: HistoricalTrustRequest,
    now: datetime,
) -> None:
    record = record_map.get("login_hours")
    meta_value = record.meta_value if record else {}
    hour_counts = meta_value.get("hour_counts")
    if not isinstance(hour_counts, list) or len(hour_counts) != 24:
        hour_counts = [0] * 24
    hour_counts[now.hour] += 1
    meta_value["hour_counts"] = hour_counts
    meta_value["updated_at"] = now.isoformat()
    if record:
        record.meta_value = meta_value
    else:
        record = UserMeta(
            org_id=payload.org_id,
            workspace_id=payload.workspace_id,
            user_id=payload.user_id,
            meta_key="login_hours",
            meta_value=meta_value,
        )
        db.add(record)
        record_map["login_hours"] = record


def _update_centroid(existing: dict | None, geo: dict, now: datetime) -> dict:
    lat = geo.get("lat")
    lon = geo.get("lon")
    if lat is None or lon is None:
        return existing or {}
    if not isinstance(existing, dict):
        existing = {}
    count = int(existing.get("count", 0))
    if count <= 0:
        return {"lat": lat, "lon": lon, "count": 1, "last_seen": now.isoformat()}
    new_count = count + 1
    new_lat = (existing.get("lat", 0) * count + lat) / new_count
    new_lon = (existing.get("lon", 0) * count + lon) / new_count
    return {"lat": new_lat, "lon": new_lon, "count": new_count, "last_seen": now.isoformat()}


def _location_key(geo: dict) -> str:
    lat = geo.get("lat")
    lon = geo.get("lon")
    if lat is None or lon is None:
        return "unknown"
    return f"{round(float(lat), 2)},{round(float(lon), 2)}"


def _parse_user_agent(user_agent: str) -> tuple[str | None, int | None]:
    ua = (user_agent or "").lower()
    family = None
    if "edg/" in ua:
        family = "edge"
    elif "chrome/" in ua and "chromium" not in ua:
        family = "chrome"
    elif "firefox/" in ua:
        family = "firefox"
    elif "safari/" in ua and "chrome" not in ua:
        family = "safari"
    elif "opera" in ua or "opr/" in ua:
        family = "opera"

    major = None
    for prefix in ("edg/", "chrome/", "firefox/", "version/"):
        if prefix in ua:
            try:
                version = ua.split(prefix, 1)[1].split(" ", 1)[0]
                major = int(version.split(".")[0])
            except Exception:
                major = None
            break
    return family, major


def _parse_iso(value: object) -> datetime | None:
    if not value:
        return None
    if isinstance(value, datetime):
        return value
    try:
        return datetime.fromisoformat(str(value).replace("Z", "+00:00"))
    except ValueError:
        return None
