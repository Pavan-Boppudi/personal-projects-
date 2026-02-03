"""Telemetry batch API routes."""

from __future__ import annotations

from datetime import datetime
import json
import logging
from uuid import UUID
from concurrent.futures import ThreadPoolExecutor

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from ...core._00_settings import settings
from ...core.utils import get_db_pool
from ...core._25_org_workspace import resolve_org_workspace_async
from ...db._05_session import get_db
from .._33_sdk_decision._01_schemas import SdkDecisionRequest
from .._33_sdk_decision._02_service import evaluate_sdk_decision
from ._01_schemas import TelemetryBatchCreate, TelemetryBatchRead
from ._02_service import (
    _summarize_payload,
    create_telemetry_batch,
    get_telemetry_batch,
    list_telemetry_batches,
)

router = APIRouter(prefix="/telemetry-batches", tags=["telemetry-batches"])
logger = logging.getLogger(__name__)
_DECISION_EXECUTOR = ThreadPoolExecutor(max_workers=2)


def _normalize_uuid(value: object) -> object:
    if isinstance(value, UUID):
        return str(value)
    return value


def _extract_user_id(payload: TelemetryBatchCreate) -> int | None:
    if payload.user_id is not None:
        return payload.user_id
    if not isinstance(payload.payload, dict):
        return None
    identity = payload.payload.get("identity")
    if isinstance(identity, dict):
        user_id = identity.get("user_id")
        if isinstance(user_id, int):
            return user_id
        if isinstance(user_id, str):
            return int(user_id) if user_id.isdigit() else user_id
        user = identity.get("user")
        if isinstance(user, dict) and isinstance(user.get("user_id"), int):
            return user["user_id"]
        if isinstance(user, dict):
            nested = user.get("user_id")
            if isinstance(nested, str):
                return int(nested) if nested.isdigit() else nested
    return None


def _extract_user_uuid(payload: TelemetryBatchCreate) -> str | None:
    if not isinstance(payload.payload, dict):
        return None
    identity = payload.payload.get("identity")
    if isinstance(identity, dict):
        if isinstance(identity.get("user_uuid"), str):
            return identity["user_uuid"]
        user = identity.get("user")
        if isinstance(user, dict) and isinstance(user.get("user_uuid"), str):
            return user["user_uuid"]
    return None


def _run_sdk_decision_from_telemetry(
    sessionmaker,
    decision_payload: SdkDecisionRequest,
) -> None:
    db = sessionmaker()
    try:
        if decision_payload.user_id is None and decision_payload.user_uuid is None:
            logger.warning(
                "sdk_decision skipped: missing user_id session_id=%s",
                decision_payload.session_id,
            )
            return
        evaluate_sdk_decision(
            db,
            decision_payload,
            schedule_task=lambda fn, *args, **kwargs: _DECISION_EXECUTOR.submit(
                fn, *args, **kwargs
            ),
        )
    except Exception:
        logger.exception(
            "sdk_decision failed for session_id=%s",
            decision_payload.session_id,
        )
    finally:
        db.close()


@router.post("", response_model=TelemetryBatchRead)
async def create_telemetry_batch_endpoint(
    payload: TelemetryBatchCreate,
    request: Request,
    background_tasks: BackgroundTasks,
) -> TelemetryBatchRead:
    if settings.database_type.lower() in {"postgres", "postgresql"}:
        pool = await get_db_pool()
        now = datetime.utcnow()
        payload_dict = payload.payload if isinstance(payload.payload, dict) else {}
        payload_json = payload.payload
        if not isinstance(payload_json, str):
            payload_json = json.dumps(payload_dict, default=str)
        async with pool.acquire() as conn:
            async with conn.transaction():
                org_uuid, workspace_uuid = await resolve_org_workspace_async(
                    conn,
                    org_value=payload.org_id,
                    workspace_value=payload.workspace_id,
                )
                row = await conn.fetchrow(
                    """
                    INSERT INTO telemetry_batches (
                        device_client_id,
                        session_id,
                        session_pulse,
                        mode,
                        action,
                        payload,
                        org_id,
                        workspace_id,
                        created_at,
                        updated_at
                    )
                    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
                    RETURNING
                        id,
                        device_client_id,
                        session_id,
                        session_pulse,
                        mode,
                        action,
                        payload,
                        org_id,
                        workspace_id,
                        created_at,
                        updated_at
                    """,
                    payload.device_client_id,
                    payload.session_id,
                    payload.session_pulse,
                    payload.mode,
                    payload.action,
                    payload_json,
                    org_uuid,
                    workspace_uuid,
                    now,
                    now,
                )
        summary = _summarize_payload(payload_dict)
        logger.info(
            "telemetry_batch stored id=%s session_id=%s pulse=%s mode=%s action=%s "
            "keyboard_events=%s mouse_gestures=%s device_present=%s network_present=%s "
            "org_id=%s workspace_id=%s",
            row["id"],
            row["session_id"],
            row["session_pulse"],
            row["mode"],
            row["action"],
            summary["keyboard_events"],
            summary["mouse_gestures"],
            summary["device_present"],
            summary["network_present"],
            row["org_id"],
            row["workspace_id"],
        )
        record = dict(row)
        record["org_id"] = _normalize_uuid(record.get("org_id"))
        record["workspace_id"] = _normalize_uuid(record.get("workspace_id"))
        if isinstance(record.get("payload"), str):
            try:
                record["payload"] = json.loads(record["payload"])
            except json.JSONDecodeError:
                record["payload"] = {}
        decision_user_id = _extract_user_id(payload)
        decision_user_uuid = _extract_user_uuid(payload)
        if decision_user_id is not None or decision_user_uuid is not None:
            decision_payload = SdkDecisionRequest(
                session_id=payload.session_id,
                session_pulse=payload.session_pulse,
                device_client_id=payload.device_client_id,
                user_id=decision_user_id,
                user_uuid=decision_user_uuid,
                mode=payload.mode,
                action=payload.action,
                org_id=org_uuid,
                workspace_id=workspace_uuid,
                include_vectors=True,
            )
            background_tasks.add_task(
                _run_sdk_decision_from_telemetry,
                request.app.state.sessionmaker,
                decision_payload,
            )
        else:
            logger.warning(
                "telemetry_batch missing user identity; skipping sdk_decision session_id=%s",
                payload.session_id,
            )
        return TelemetryBatchRead(**record)

    db: Session = request.app.state.sessionmaker()
    try:
        record = create_telemetry_batch(db, payload)
        decision_user_id = _extract_user_id(payload)
        decision_user_uuid = _extract_user_uuid(payload)
        if decision_user_id is not None or decision_user_uuid is not None:
            decision_payload = SdkDecisionRequest(
                session_id=payload.session_id,
                session_pulse=payload.session_pulse,
                device_client_id=payload.device_client_id,
                user_id=decision_user_id,
                user_uuid=decision_user_uuid,
                mode=payload.mode,
                action=payload.action,
                org_id=payload.org_id,
                workspace_id=payload.workspace_id,
                include_vectors=True,
            )
            background_tasks.add_task(
                _run_sdk_decision_from_telemetry,
                request.app.state.sessionmaker,
                decision_payload,
            )
        else:
            logger.warning(
                "telemetry_batch missing user identity; skipping sdk_decision session_id=%s",
                payload.session_id,
            )
        return TelemetryBatchRead.model_validate(record)
    finally:
        db.close()


@router.get("", response_model=list[TelemetryBatchRead])
def list_telemetry_batches_endpoint(
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db),
) -> list[TelemetryBatchRead]:
    return [TelemetryBatchRead.model_validate(item) for item in list_telemetry_batches(db, skip, limit)]


@router.get("/{record_id}", response_model=TelemetryBatchRead)
def get_telemetry_batch_endpoint(
    record_id: int,
    db: Session = Depends(get_db),
) -> TelemetryBatchRead:
    record = get_telemetry_batch(db, record_id)
    if not record:
        raise HTTPException(status_code=404, detail="Telemetry batch not found")
    return TelemetryBatchRead.model_validate(record)
