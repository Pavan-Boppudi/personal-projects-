"""Keyboard bot detection service layer."""

from __future__ import annotations

from typing import Iterable

from sqlalchemy import select
from sqlalchemy.orm import Session

from ...db.models import KeyboardAlpha, KeyboardBotScore, TelemetryBatch
from ._01_schemas import KeyboardBotDetectionRequest
from ._03_scoring import KeyboardBotConfig, score_keyboard_bot


def evaluate_keyboard_bot_detection(
    db: Session,
    payload: KeyboardBotDetectionRequest,
) -> dict:
    """Evaluate keyboard bot detection and persist the score."""

    keyboard_blocks = []
    if payload.session_id:
        keyboard_blocks.extend(
            _load_keyboard_blocks_from_batches(
                db,
                payload.session_id,
                payload.org_id,
                payload.workspace_id,
                payload.session_pulse,
            )
        )

    if payload.keyboard_alpha_id is not None:
        keyboard_blocks.extend(
            _load_keyboard_blocks_from_keyboard_alpha(
                db,
                payload.keyboard_alpha_id,
                payload.org_id,
                payload.workspace_id,
            )
        )

    events, timing = _extract_events_and_timing(keyboard_blocks)

    result = score_keyboard_bot(events, timing, KeyboardBotConfig())
    result["components"]["status"] = result["status"]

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

    return result


def _load_keyboard_blocks_from_batches(
    db: Session,
    session_id: str,
    org_id: str,
    workspace_id: str,
    session_pulse: int | None,
) -> list[dict]:
    query = select(TelemetryBatch).where(
        TelemetryBatch.session_id == session_id,
        TelemetryBatch.org_id == org_id,
        TelemetryBatch.workspace_id == workspace_id,
    )
    if session_pulse is not None:
        query = query.where(TelemetryBatch.session_pulse == session_pulse)
    batches = db.execute(query).scalars().all()

    blocks: list[dict] = []
    for batch in batches:
        block = _extract_keyboard_block(batch.payload or {})
        if block:
            blocks.append(block)
    return blocks


def _load_keyboard_blocks_from_keyboard_alpha(
    db: Session,
    keyboard_alpha_id: int,
    org_id: str,
    workspace_id: str,
) -> list[dict]:
    record = (
        db.execute(
            select(KeyboardAlpha).where(
                KeyboardAlpha.id == keyboard_alpha_id,
                KeyboardAlpha.org_id == org_id,
                KeyboardAlpha.workspace_id == workspace_id,
            )
        )
        .scalars()
        .first()
    )
    if not record:
        return []
    block = _extract_keyboard_block(record.keyboard_alpha_payload or {})
    return [block] if block else []


def _extract_keyboard_block(payload: dict) -> dict | None:
    telemetry = payload.get("telemetry") if isinstance(payload, dict) else None
    if isinstance(telemetry, dict) and isinstance(telemetry.get("keyboard"), dict):
        return telemetry.get("keyboard")
    if isinstance(payload, dict) and isinstance(payload.get("keyboard"), dict):
        return payload.get("keyboard")
    return None


def _extract_events_and_timing(blocks: Iterable[dict]) -> tuple[list, list]:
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
