"""Mouse bot detection service layer."""

from __future__ import annotations

from typing import Iterable

from sqlalchemy import select
from sqlalchemy.orm import Session

from ...db.models import MouseAlpha, MouseBotScore, TelemetryBatch
from ._01_schemas import MouseBotDetectionRequest
from ._03_scoring import MouseBotConfig, score_mouse_bot


def evaluate_mouse_bot_detection(db: Session, payload: MouseBotDetectionRequest) -> dict:
    """Evaluate mouse bot detection and persist the score."""

    mouse_blocks = []
    if payload.session_id:
        mouse_blocks.extend(
            _load_mouse_blocks_from_batches(
                db,
                payload.session_id,
                payload.org_id,
                payload.workspace_id,
                payload.session_pulse,
            )
        )

    if payload.mouse_alpha_id is not None:
        mouse_blocks.extend(
            _load_mouse_blocks_from_mouse_alpha(
                db,
                payload.mouse_alpha_id,
                payload.org_id,
                payload.workspace_id,
            )
        )

    gestures = _extract_gestures(mouse_blocks)
    metadata = _extract_mouse_metadata(mouse_blocks)

    result = score_mouse_bot(gestures, MouseBotConfig(), metadata=metadata)
    result["components"]["status"] = result["status"]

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

    return result


def _load_mouse_blocks_from_batches(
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
        payload = batch.payload or {}
        block = _extract_mouse_block(payload)
        if block:
            blocks.append(_enrich_mouse_block(block, payload))
    return blocks


def _load_mouse_blocks_from_mouse_alpha(
    db: Session,
    mouse_alpha_id: int,
    org_id: str,
    workspace_id: str,
) -> list[dict]:
    record = (
        db.execute(
            select(MouseAlpha).where(
                MouseAlpha.id == mouse_alpha_id,
                MouseAlpha.org_id == org_id,
                MouseAlpha.workspace_id == workspace_id,
            )
        )
        .scalars()
        .first()
    )
    if not record:
        return []
    block = _extract_mouse_block(record.mouse_alpha_payload or {})
    return [block] if block else []


def _extract_mouse_block(payload: dict) -> dict | None:
    telemetry = payload.get("telemetry") if isinstance(payload, dict) else None
    if isinstance(telemetry, dict) and isinstance(telemetry.get("mouse"), dict):
        return telemetry.get("mouse")
    if isinstance(payload, dict) and isinstance(payload.get("mouse"), dict):
        return payload.get("mouse")
    return None


def _enrich_mouse_block(block: dict, payload: dict) -> dict:
    enriched = dict(block)
    if isinstance(payload, dict):
        if "context" in payload and isinstance(payload.get("context"), dict):
            enriched["context"] = payload.get("context")
        if "capabilities" in payload and isinstance(payload.get("capabilities"), dict):
            enriched["capabilities"] = payload.get("capabilities")
    return enriched


def _extract_gestures(blocks: Iterable[dict]) -> list:
    gestures: list = []
    for block in blocks:
        block_gestures = block.get("gestures") if isinstance(block, dict) else None
        if isinstance(block_gestures, list):
            gestures.extend(block_gestures)
    return gestures


def _extract_mouse_metadata(blocks: Iterable[dict]) -> dict:
    metadata: dict = {}
    for block in blocks:
        if not isinstance(block, dict):
            continue
        aggregates = block.get("batch_aggregates")
        if isinstance(aggregates, dict):
            gps = aggregates.get("gestures_per_second")
            if isinstance(gps, (int, float)):
                current = metadata.get("gestures_per_second")
                metadata["gestures_per_second"] = max(current or 0.0, float(gps))
        context = block.get("context")
        if isinstance(context, dict) and "user_agent" in context and "user_agent" not in metadata:
            metadata["user_agent"] = context.get("user_agent")
        capabilities = block.get("capabilities")
        if isinstance(capabilities, dict) and "capabilities" not in metadata:
            metadata["capabilities"] = capabilities
    return metadata
