"""Unified bot detection call service."""

from __future__ import annotations

import logging
from concurrent.futures import ThreadPoolExecutor
from typing import Iterable

from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from ...db.models import DeviceAlpha, KeyboardBotScore, MouseBotScore, NetworkAlpha, TelemetryBatch
from .._28_keyboard_bot_detection._03_scoring import KeyboardBotConfig, score_keyboard_bot
from .._29_mouse_bot_detection._03_scoring import MouseBotConfig, score_mouse_bot
from ._03_device_network_scoring import DeviceNetworkBotConfig, score_device_network_bot
from ._01_schemas import BotDetectionCallRequest

logger = logging.getLogger(__name__)


def evaluate_bot_detection_call(
    db: Session,
    payload: BotDetectionCallRequest,
    *,
    persist: bool = True,
    batches: list[TelemetryBatch] | None = None,
) -> dict:
    """Evaluate keyboard + mouse bot detection for a session pulse."""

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
    logger.info(
        "bot_detection start session_id=%s pulse=%s batches=%s org_id=%s workspace_id=%s",
        payload.session_id,
        payload.session_pulse,
        len(batches),
        payload.org_id,
        payload.workspace_id,
    )

    keyboard_blocks = []
    mouse_blocks = []
    device_blocks = []
    network_blocks = []
    mouse_metadata: dict = {}
    context: dict | None = None
    capabilities: dict | None = None
    device_client_id = payload.device_client_id
    for batch in batches:
        batch_payload = batch.payload or {}
        device_client_id = device_client_id or batch.device_client_id
        batch_context = _extract_payload_context(batch_payload, "context")
        if batch_context and context is None:
            context = batch_context
        batch_capabilities = _extract_payload_context(batch_payload, "capabilities")
        if batch_capabilities and capabilities is None:
            capabilities = batch_capabilities

        keyboard_block = _extract_block(batch_payload, "keyboard")
        if keyboard_block:
            keyboard_blocks.append(keyboard_block)
        mouse_block = _extract_block(batch_payload, "mouse")
        if mouse_block:
            mouse_blocks.append(mouse_block)
            _update_mouse_metadata(mouse_metadata, mouse_block, batch_payload)
        device_block = _extract_block(batch_payload, "device")
        if device_block:
            device_blocks.append(device_block)
        network_block = _extract_block(batch_payload, "network")
        if network_block:
            network_blocks.append(network_block)

    keyboard_events, keyboard_timing = _extract_keyboard_events(keyboard_blocks)
    mouse_gestures = _extract_mouse_gestures(mouse_blocks)
    logger.info(
        "bot_detection input session_id=%s pulse=%s keyboard_events=%s mouse_gestures=%s "
        "device_blocks=%s network_blocks=%s",
        payload.session_id,
        payload.session_pulse,
        len(keyboard_events),
        len(mouse_gestures),
        len(device_blocks),
        len(network_blocks),
    )

    with ThreadPoolExecutor(max_workers=2) as executor:
        keyboard_future = executor.submit(
            score_keyboard_bot, keyboard_events, keyboard_timing, KeyboardBotConfig()
        )
        mouse_future = executor.submit(
            score_mouse_bot, mouse_gestures, MouseBotConfig(), metadata=mouse_metadata
        )
        keyboard_result = keyboard_future.result()
        mouse_result = mouse_future.result()

    device_payload = device_blocks[-1] if device_blocks else None
    network_payload = network_blocks[-1] if network_blocks else None

    if device_payload is None and device_client_id:
        device_payload = _load_latest_device_alpha(
            db, device_client_id, payload.org_id, payload.workspace_id
        )
    if network_payload is None and device_client_id:
        network_payload = _load_latest_network_alpha(
            db, device_client_id, payload.org_id, payload.workspace_id
        )

    input_summary = _build_input_summary(keyboard_result, mouse_result)
    untrusted_rate = keyboard_result.get("components", {}).get("untrusted_rate")
    if untrusted_rate is None:
        untrusted_rate = mouse_result.get("components", {}).get("untrusted_rate")
    device_network_result = score_device_network_bot(
        device_payload,
        network_payload,
        context=context,
        capabilities=capabilities,
        input_summary=input_summary,
        untrusted_rate=untrusted_rate,
        config=DeviceNetworkBotConfig(),
    )

    keyboard_result["components"]["status"] = keyboard_result["status"]
    mouse_result["components"]["status"] = mouse_result["status"]
    device_network_result["components"]["status"] = device_network_result["status"]

    if persist:
        _persist_keyboard_score(db, payload, keyboard_result)
        _persist_mouse_score(db, payload, mouse_result)

    status = _resolve_status(keyboard_result, mouse_result, device_network_result)
    logger.info(
        "bot_detection result session_id=%s pulse=%s status=%s keyboard_score=%.2f "
        "mouse_score=%.2f device_score=%.2f overall_score=%.2f",
        payload.session_id,
        payload.session_pulse,
        status,
        float(keyboard_result.get("score", 0.0)),
        float(mouse_result.get("score", 0.0)),
        float(device_network_result.get("score", 0.0)),
        float(
            max(
                keyboard_result.get("score", 0.0),
                mouse_result.get("score", 0.0),
                device_network_result.get("score", 0.0),
            )
        ),
    )

    summary = {
        "overall_bot_score": max(
            keyboard_result["score"], mouse_result["score"], device_network_result["score"]
        ),
        "overall_confidence": max(
            keyboard_result["confidence"],
            mouse_result["confidence"],
            device_network_result["confidence"],
        ),
        "keyboard_rules_triggered": keyboard_result.get("components", {}).get("rules_triggered", 0),
        "mouse_rules_triggered": mouse_result.get("components", {}).get("rules_triggered", 0),
        "device_network_rules_triggered": device_network_result.get("components", {}).get(
            "rules_triggered", 0
        ),
    }

    return {
        "status": status,
        "session_id": payload.session_id,
        "session_pulse": payload.session_pulse,
        "bot_checks": {
            "keyboard": keyboard_result,
            "mouse": mouse_result,
            "device_network": device_network_result,
        },
        "summary": summary,
    }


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


def _extract_keyboard_events(blocks: Iterable[dict]) -> tuple[list, list]:
    events: list = []
    timing: list = []
    for block in blocks:
        block_events = block.get("events") if isinstance(block, dict) else None
        if isinstance(block_events, list):
            events.extend(block_events)
        block_timing = block.get("timing") if isinstance(block, dict) else None
        if isinstance(block_timing, list):
            timing.extend(block_timing)
    return events, timing


def _extract_mouse_gestures(blocks: Iterable[dict]) -> list:
    gestures: list = []
    for block in blocks:
        block_gestures = block.get("gestures") if isinstance(block, dict) else None
        if isinstance(block_gestures, list):
            gestures.extend(block_gestures)
    return gestures


def _update_mouse_metadata(metadata: dict, block: dict, payload: dict) -> None:
    if isinstance(block.get("batch_aggregates"), dict):
        gps = block["batch_aggregates"].get("gestures_per_second")
        if isinstance(gps, (int, float)):
            current = metadata.get("gestures_per_second", 0.0)
            metadata["gestures_per_second"] = max(current, float(gps))
    if "user_agent" not in metadata:
        context = payload.get("context")
        if isinstance(context, dict) and "user_agent" in context:
            metadata["user_agent"] = context.get("user_agent")
    if "capabilities" not in metadata:
        capabilities = payload.get("capabilities")
        if isinstance(capabilities, dict):
            metadata["capabilities"] = capabilities


def _load_latest_device_alpha(
    db: Session,
    device_client_id: str,
    org_id: str,
    workspace_id: str,
) -> dict | None:
    record = (
        db.execute(
            select(DeviceAlpha)
            .where(
                DeviceAlpha.device_client_id == device_client_id,
                DeviceAlpha.org_id == org_id,
                DeviceAlpha.workspace_id == workspace_id,
            )
            .order_by(desc(DeviceAlpha.created_at))
        )
        .scalars()
        .first()
    )
    return record.device_alpha_payload if record else None


def _load_latest_network_alpha(
    db: Session,
    device_client_id: str,
    org_id: str,
    workspace_id: str,
) -> dict | None:
    record = (
        db.execute(
            select(NetworkAlpha)
            .where(
                NetworkAlpha.device_client_id == device_client_id,
                NetworkAlpha.org_id == org_id,
                NetworkAlpha.workspace_id == workspace_id,
            )
            .order_by(desc(NetworkAlpha.created_at))
        )
        .scalars()
        .first()
    )
    return record.network_alpha_payload if record else None


def _persist_keyboard_score(
    db: Session,
    payload: BotDetectionCallRequest,
    result: dict,
) -> None:
    event_count = result.get("components", {}).get("event_count", 0)
    if event_count <= 0:
        return
    record = KeyboardBotScore(
        session_id=payload.session_id,
        score=result["score"],
        confidence=result["confidence"],
        rule_flags_json=result["rule_flags"],
        components_json=result["components"],
        org_id=payload.org_id,
        workspace_id=payload.workspace_id,
        user_id=payload.user_id,
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    logger.info(
        "bot_detection keyboard_score stored id=%s session_id=%s score=%.2f events=%s",
        record.id,
        payload.session_id,
        float(result.get("score", 0.0)),
        event_count,
    )


def _persist_mouse_score(
    db: Session,
    payload: BotDetectionCallRequest,
    result: dict,
) -> None:
    event_count = result.get("components", {}).get("event_count", 0)
    if event_count <= 0:
        return
    record = MouseBotScore(
        session_id=payload.session_id,
        score=result["score"],
        confidence=result["confidence"],
        rule_flags_json=result["rule_flags"],
        components_json=result["components"],
        org_id=payload.org_id,
        workspace_id=payload.workspace_id,
        user_id=payload.user_id,
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    logger.info(
        "bot_detection mouse_score stored id=%s session_id=%s score=%.2f events=%s",
        record.id,
        payload.session_id,
        float(result.get("score", 0.0)),
        event_count,
    )


def _build_input_summary(keyboard_result: dict, mouse_result: dict) -> dict:
    touch_rate = mouse_result.get("components", {}).get("touch_rate")
    mouse_rate = mouse_result.get("components", {}).get("mouse_rate")
    keyboard_events = keyboard_result.get("components", {}).get("event_count", 0)
    touch_only = (
        touch_rate is not None
        and touch_rate >= 0.9
        and (mouse_rate or 0.0) <= 0.1
        and keyboard_events == 0
    )
    mouse_only = (
        mouse_rate is not None
        and mouse_rate >= 0.9
        and (touch_rate or 0.0) <= 0.1
        and keyboard_events == 0
    )
    return {
        "touch_rate": touch_rate,
        "mouse_rate": mouse_rate,
        "keyboard_event_count": keyboard_events,
        "touch_only": touch_only,
        "mouse_only": mouse_only,
    }


def _resolve_status(keyboard_result: dict, mouse_result: dict, device_result: dict) -> str:
    statuses = {keyboard_result.get("status"), mouse_result.get("status"), device_result.get("status")}
    if "ok" in statuses:
        return "ok"
    if "insufficient_data" in statuses:
        return "insufficient_data"
    if "invalid_payload" in statuses:
        return "invalid_payload"
    return "unknown"
