"""SDK decision output service."""

from __future__ import annotations

import logging
import secrets
import threading
from concurrent.futures import ThreadPoolExecutor
from contextlib import contextmanager
from types import SimpleNamespace
from typing import Any, Callable
from uuid import UUID
from datetime import datetime
from time import perf_counter

from sqlalchemy import func, select
from sqlalchemy.orm import Session, sessionmaker

from ...db.models import (
    HistoricalTrustScore,
    Session as SessionRecord,
    SdkOutput,
    TelemetryBatch,
    User,
)
from .._30_bot_detection_call._01_schemas import BotDetectionCallRequest
from .._30_bot_detection_call._02_service import evaluate_bot_detection_call
from .._31_historical_trust._01_schemas import HistoricalTrustGeo, HistoricalTrustRequest
from .._31_historical_trust._02_service import evaluate_historical_trust
from .._32_keyboard_vectorization._01_schemas import KeyboardVectorRequest
from .._32_keyboard_vectorization._02_service import (
    compute_keyboard_vector,
    update_keyboard_profiles,
)
from .._32_mouse_vectors._01_schemas import MouseVectorRequest
from .._32_mouse_vectors._02_service import compute_mouse_vector, update_mouse_profiles
from .._34_ai_scores._02_service import compute_ai_scores, persist_ai_scores
from ...core._00_settings import settings
from ...core._25_org_workspace import resolve_org_workspace_sync
from ...core._30_mouse_vectorization import pack_vector, unpack_vector
from ...core._40_qdrant import (
    delete_point,
    ensure_collection,
    get_qdrant_client,
    upsert_vector,
)
from ...db.models import KeyboardVector, MouseVector
from ._01_schemas import SdkDecisionRevalidateRequest, SdkDecisionRequest

DEEP_AI_REQUIRED_SESSIONS = 5

logger = logging.getLogger(__name__)


class _PerfTracker:
    def __init__(self) -> None:
        self._start = perf_counter()
        self._lock = threading.Lock()
        self.timings_ms: dict[str, float] = {}
        self.meta: dict[str, Any] = {}

    @contextmanager
    def step(self, name: str):
        start = perf_counter()
        try:
            yield
        finally:
            self.record(name, (perf_counter() - start) * 1000)

    def record(self, name: str, elapsed_ms: float) -> None:
        with self._lock:
            self.timings_ms[name] = round(float(elapsed_ms), 2)

    def to_dict(self, *, cache: dict | None = None) -> dict:
        payload: dict[str, Any] = {
            "total_ms": round((perf_counter() - self._start) * 1000, 2),
            "timings_ms": dict(self.timings_ms),
        }
        if self.meta:
            payload["meta"] = dict(self.meta)
        if cache is not None:
            payload["cache"] = cache
        return payload


def _timed_call(perf: _PerfTracker, name: str, fn: Callable[..., Any], *args, **kwargs):
    start = perf_counter()
    try:
        return fn(*args, **kwargs)
    finally:
        perf.record(name, (perf_counter() - start) * 1000)


def _attach_performance(response: dict, performance: dict) -> dict:
    response["performance"] = performance
    kbio_sdk = response.get("kbio_sdk")
    if isinstance(kbio_sdk, dict):
        enriched = dict(kbio_sdk)
        enriched["performance"] = performance
        response["kbio_sdk"] = enriched
    return response


def evaluate_sdk_decision(
    db: Session,
    payload: SdkDecisionRequest,
    *,
    schedule_task: Callable[..., None] | None = None,
) -> dict:
    """Evaluate bot, historical trust, and deep AI checks for a session."""
    perf = _PerfTracker()

    with perf.step("resolve_org_workspace"):
        org_id, workspace_id = _resolve_org_workspace(db, payload)
    with perf.step("resolve_user_identity"):
        user_id, user_uuid, _user_key = _resolve_user_identity(
            db,
            payload,
            org_id=org_id,
            workspace_id=workspace_id,
        )

    with perf.step("load_telemetry_batches"):
        batches = _load_telemetry_batches(
            db,
            payload.session_id,
            org_id,
            workspace_id,
            payload.session_pulse,
        )
    perf.meta["telemetry_batches"] = len(batches)
    with perf.step("latest_batch_timestamp"):
        latest_batch_ts = _latest_batch_timestamp(batches)
    with perf.step("load_cached_output"):
        cached_output = _load_cached_output(
            db,
            session_id=payload.session_id,
            session_pulse=payload.session_pulse,
            org_id=org_id,
            workspace_id=workspace_id,
            user_id=user_id,
        )
    cache_meta: dict[str, Any] = {
        "hit": cached_output is not None,
    }
    if cached_output is not None:
        cache_meta["output_id"] = cached_output.id
        created_at = getattr(cached_output, "created_at", None)
        if created_at is not None:
            now = datetime.now(created_at.tzinfo) if created_at.tzinfo else datetime.utcnow()
            cache_meta["age_ms"] = round((now - created_at).total_seconds() * 1000, 2)
        cached_payload = cached_output.output_payload or {}
        with perf.step("cached_output_is_fresh"):
            cache_meta["fresh"] = _cached_output_is_fresh(cached_output, latest_batch_ts)
        with perf.step("cached_output_vector_check"):
            cache_meta["includes_vectors"] = _output_includes_vectors(cached_payload)
        if cache_meta.get("fresh"):
            if not payload.include_vectors or cache_meta.get("includes_vectors"):
                logger.info(
                    "sdk_decision cache hit session_id=%s pulse=%s output_id=%s",
                    payload.session_id,
                    payload.session_pulse,
                    cached_output.id,
                )
                response = {
                    "output_id": cached_output.id,
                    **cached_payload,
                }
                performance = perf.to_dict(cache=cache_meta)
                return _attach_performance(response, performance)
            cache_meta["skip_reason"] = "missing_vectors"
        else:
            cache_meta["skip_reason"] = "stale"

    for batch in batches:
        db.expunge(batch)
    logger.info(
        "sdk_decision start session_id=%s pulse=%s user_id=%s mode=%s action=%s org_id=%s workspace_id=%s",
        payload.session_id,
        payload.session_pulse,
        user_id,
        payload.mode or "continuous",
        payload.action,
        org_id,
        workspace_id,
    )

    session_factory = _build_session_factory(db)
    with perf.step("count_user_sessions"):
        session_count = _with_session(
            session_factory, _count_user_sessions, org_id, workspace_id, user_id
        )
    perf.meta["session_count"] = session_count
    base_success = session_count <= DEEP_AI_REQUIRED_SESSIONS
    update_profiles = base_success

    bot_request = BotDetectionCallRequest(
        session_id=payload.session_id,
        session_pulse=payload.session_pulse,
        device_client_id=payload.device_client_id,
        org_id=org_id,
        workspace_id=workspace_id,
        user_id=user_id,
    )

    keyboard_request = KeyboardVectorRequest(
        session_id=payload.session_id,
        session_pulse=payload.session_pulse,
        org_id=org_id,
        workspace_id=workspace_id,
        user_id=user_id,
        vector_dim=256,
        update_profiles=update_profiles,
    )
    mouse_request = MouseVectorRequest(
        session_id=payload.session_id,
        session_pulse=payload.session_pulse,
        org_id=org_id,
        workspace_id=workspace_id,
        user_id=user_id,
        vector_dim=256,
        include_vector=True,
        update_profiles=update_profiles,
    )

    with perf.step("load_cached_historical_trust"):
        history_result = _load_cached_historical_trust(
            db,
            org_id=org_id,
            workspace_id=workspace_id,
            user_id=user_id,
        )
    perf.meta["historical_trust_cached"] = history_result is not None

    with perf.step("parallel_checks_total"):
        with ThreadPoolExecutor(max_workers=4) as executor:
            bot_future = executor.submit(
                _timed_call,
                perf,
                "bot_detection",
                _with_session,
                session_factory,
                evaluate_bot_detection_call,
                bot_request,
                persist=False,
                batches=batches,
            )
            keyboard_future = executor.submit(
                _timed_call,
                perf,
                "keyboard_vector",
                _with_session,
                session_factory,
                compute_keyboard_vector,
                keyboard_request,
                defer_qdrant=True,
                persist=False,
                batches=batches,
            )
            mouse_future = executor.submit(
                _timed_call,
                perf,
                "mouse_vector",
                _with_session,
                session_factory,
                compute_mouse_vector,
                mouse_request,
                defer_qdrant=True,
                persist=False,
                batches=batches,
            )
            history_future = None
            if history_result is None:
                history_future = executor.submit(
                    _timed_call,
                    perf,
                    "historical_trust",
                    _with_session,
                    session_factory,
                    evaluate_historical_trust,
                    HistoricalTrustRequest(
                        session_id=payload.session_id,
                        session_pulse=payload.session_pulse,
                        org_id=org_id,
                        workspace_id=workspace_id,
                        user_id=user_id,
                        device_id=payload.device_client_id,
                        ip=payload.ip,
                        asn=payload.asn,
                        timezone=payload.timezone,
                        user_agent=payload.user_agent,
                        ua_ch_platform=payload.ua_ch_platform,
                        network_fingerprint=payload.network_fingerprint,
                        event_timestamp_ms=payload.event_timestamp_ms,
                        outcome=payload.outcome,
                        geo=HistoricalTrustGeo(
                            lat=payload.geo.lat,
                            lon=payload.geo.lon,
                            accuracy=payload.geo.accuracy,
                        )
                        if payload.geo
                        else None,
                    ),
                    update_history=False,
                    persist=False,
                    batches=batches,
                )
            else:
                perf.record("historical_trust", 0.0)
            bot_result = bot_future.result()
            keyboard_result = keyboard_future.result()
            mouse_result = mouse_future.result()
            if history_future is not None:
                try:
                    history_result = history_future.result()
                except Exception as exc:
                    logger.warning(
                        "sdk_decision historical_trust compute failed session_id=%s pulse=%s error=%s",
                        payload.session_id,
                        payload.session_pulse,
                        exc,
                    )
                    history_result = _build_historical_trust_stub()

    logger.info(
        "sdk_decision bot_checks session_id=%s pulse=%s status=%s overall_bot_score=%.2f",
        payload.session_id,
        payload.session_pulse,
        bot_result.get("status"),
        float(bot_result.get("summary", {}).get("overall_bot_score", 0.0)),
    )
    logger.info(
        "sdk_decision keyboard_vector session_id=%s pulse=%s status=%s vector_id=%s sample_count=%s",
        payload.session_id,
        payload.session_pulse,
        keyboard_result.get("status"),
        keyboard_result.get("vector_id"),
        keyboard_result.get("sample_count"),
    )
    logger.info(
        "sdk_decision mouse_vector session_id=%s pulse=%s status=%s vector_id=%s sample_count=%s",
        payload.session_id,
        payload.session_pulse,
        mouse_result.get("status"),
        mouse_result.get("vector_id"),
        mouse_result.get("sample_count"),
    )

    post_db = session_factory()
    try:
        with perf.step("ai_scores"):
            if session_count <= DEEP_AI_REQUIRED_SESSIONS:
                ai_scores = _build_learning_ai_scores(
                    bot_result,
                    session_id=payload.session_id,
                    session_pulse=payload.session_pulse,
                    org_id=org_id,
                    workspace_id=workspace_id,
                    user_id=user_id,
                )
            else:
                keyboard_vector_stub = _build_keyboard_vector_stub(
                    keyboard_result,
                    org_id=org_id,
                    workspace_id=workspace_id,
                    user_id=user_id,
                )
                mouse_vector_stub = _build_mouse_vector_stub(
                    mouse_result,
                    org_id=org_id,
                    workspace_id=workspace_id,
                    user_id=user_id,
                )
                ai_scores = compute_ai_scores(
                    post_db,
                    session_id=payload.session_id,
                    session_pulse=payload.session_pulse,
                    org_id=org_id,
                    workspace_id=workspace_id,
                    user_id=user_id,
                    keyboard_vector_id=None,
                    mouse_vector_id=None,
                    keyboard_vector=keyboard_vector_stub,
                    mouse_vector=mouse_vector_stub,
                    include_neighbors=False,
                    keyboard_bot_score=bot_result.get("bot_checks", {}).get("keyboard", {}).get("score", 0.0),
                    mouse_bot_score=bot_result.get("bot_checks", {}).get("mouse", {}).get("score", 0.0),
                    device_network_bot_score=bot_result.get("bot_checks", {})
                    .get("device_network", {})
                    .get("score", 0.0),
                )

        allow_vectors = base_success or ai_scores.get("anomaly_level") == "low"
        perf.meta["allow_vectors"] = allow_vectors
        perf.meta["include_vectors"] = payload.include_vectors
        logger.info(
            "sdk_decision ai_scores session_id=%s pulse=%s anomaly=%s overall_score_100=%.2f allow_vectors=%s",
            payload.session_id,
            payload.session_pulse,
            ai_scores.get("anomaly_level"),
            float(ai_scores.get("overall_score_100", 0.0)),
            allow_vectors,
        )

        if not allow_vectors:
            _mark_vector_skipped(keyboard_result)
            _mark_vector_skipped(mouse_result)
        else:
            keyboard_result.setdefault("components", {})["gated"] = False
            mouse_result.setdefault("components", {})["gated"] = False
        logger.info(
            "sdk_decision historical_trust session_id=%s pulse=%s status=%s",
            payload.session_id,
            payload.session_pulse,
            history_result.get("status"),
        )

        with perf.step("deep_ai_payload"):
            deep_ai = _build_deep_ai_payload(
                session_count,
                keyboard_result,
                mouse_result,
                include_vectors=payload.include_vectors,
            )
        logger.info(
            "sdk_decision deep_ai session_id=%s pulse=%s status=%s sessions_seen=%s remaining=%s",
            payload.session_id,
            payload.session_pulse,
            deep_ai.get("status"),
            deep_ai.get("sessions_seen"),
            deep_ai.get("sessions_remaining"),
        )

        ai_score_id = None
        qdrant_status = {"status": "deferred" if schedule_task else "disabled"}
        perf.meta["qdrant_mode"] = qdrant_status.get("status")

        output = {
            "kbio_sdk": {
                "user_id": user_id,
                "user_uuid": user_uuid,
                "session_id": payload.session_id,
                "session_pulse": payload.session_pulse,
                "org_id": org_id,
                "workspace_id": workspace_id,
                "session_count": session_count,
                "event": {
                    "mode": payload.mode or "continuous",
                    "action": payload.action,
                },
                "bot_checks": _normalize_bot_checks(bot_result),
                "historical_checks": history_result,
                "deep_ai": deep_ai,
                "ai_scores": {**ai_scores, "score_id": ai_score_id},
                "vector_store": qdrant_status,
            },
            "policy_checks": {},
        }

        with perf.step("persist_output"):
            output_id = _persist_output(
                post_db,
                session_id=payload.session_id,
                session_pulse=payload.session_pulse,
                org_id=org_id,
                workspace_id=workspace_id,
                user_id=user_id,
                output=output,
                perf=perf,
            )
        logger.info(
            "sdk_decision output stored id=%s session_id=%s pulse=%s user_id=%s",
            output_id,
            payload.session_id,
            payload.session_pulse,
            user_id,
        )
    finally:
        post_db.close()

    if schedule_task:
        perf.meta["persist_artifacts"] = "scheduled"
        payload_copy = payload.model_copy(
            update={"org_id": org_id, "workspace_id": workspace_id}
        )
        schedule_task(
            _persist_decision_artifacts_background,
            session_factory,
            payload_copy,
            allow_vectors,
        )
    else:
        sync_db = session_factory()
        try:
            with perf.step("persist_artifacts"):
                _persist_decision_artifacts(sync_db, payload, allow_vectors)
        finally:
            sync_db.close()

    performance = perf.to_dict(cache=cache_meta)
    response = {
        "output_id": output_id,
        "kbio_sdk": output["kbio_sdk"],
        "policy_checks": output["policy_checks"],
    }
    return _attach_performance(response, performance)


def evaluate_sdk_revalidate(db: Session, payload: SdkDecisionRevalidateRequest) -> dict:
    """Revalidate a session after OTP/MFA and force vector/history updates."""
    perf = _PerfTracker()

    with perf.step("resolve_org_workspace"):
        org_id, workspace_id = _resolve_org_workspace(db, payload)
    with perf.step("resolve_user_identity"):
        user_id, user_uuid, _user_key = _resolve_user_identity(
            db,
            payload,
            org_id=org_id,
            workspace_id=workspace_id,
        )
    with perf.step("count_user_sessions"):
        session_count = _count_user_sessions(db, org_id, workspace_id, user_id)
    perf.meta["session_count"] = session_count
    perf.meta["include_vectors"] = payload.include_vectors

    with perf.step("bot_detection"):
        bot_result = evaluate_bot_detection_call(
            db,
            BotDetectionCallRequest(
                session_id=payload.session_id,
                session_pulse=payload.session_pulse,
                device_client_id=payload.device_client_id,
                org_id=org_id,
                workspace_id=workspace_id,
                user_id=user_id,
            ),
        )

    keyboard_request = KeyboardVectorRequest(
        session_id=payload.session_id,
        session_pulse=payload.session_pulse,
        org_id=org_id,
        workspace_id=workspace_id,
        user_id=user_id,
        vector_dim=256,
        update_profiles=True,
    )
    with perf.step("keyboard_vector"):
        keyboard_result = compute_keyboard_vector(db, keyboard_request)

    mouse_request = MouseVectorRequest(
        session_id=payload.session_id,
        session_pulse=payload.session_pulse,
        org_id=org_id,
        workspace_id=workspace_id,
        user_id=user_id,
        vector_dim=256,
        include_vector=True,
        update_profiles=True,
    )
    with perf.step("mouse_vector"):
        mouse_result = compute_mouse_vector(db, mouse_request)

    with perf.step("ai_scores"):
        ai_scores = compute_ai_scores(
            db,
            session_id=payload.session_id,
            session_pulse=payload.session_pulse,
            org_id=org_id,
            workspace_id=workspace_id,
            user_id=user_id,
            keyboard_vector_id=keyboard_result.get("vector_id"),
            mouse_vector_id=mouse_result.get("vector_id"),
            keyboard_bot_score=bot_result.get("bot_checks", {}).get("keyboard", {}).get("score", 0.0),
            mouse_bot_score=bot_result.get("bot_checks", {}).get("mouse", {}).get("score", 0.0),
            device_network_bot_score=bot_result.get("bot_checks", {})
            .get("device_network", {})
            .get("score", 0.0),
        )
    with perf.step("persist_ai_scores"):
        ai_score_id = persist_ai_scores(
            db,
            session_id=payload.session_id,
            session_pulse=payload.session_pulse,
            org_id=org_id,
            workspace_id=workspace_id,
            user_id=user_id,
            scores=ai_scores,
        )

    with perf.step("historical_trust"):
        history_result = evaluate_historical_trust(
            db,
            HistoricalTrustRequest(
                session_id=payload.session_id,
                session_pulse=payload.session_pulse,
                org_id=org_id,
                workspace_id=workspace_id,
                user_id=user_id,
                device_id=payload.device_client_id,
                ip=payload.ip,
                asn=payload.asn,
                timezone=payload.timezone,
                user_agent=payload.user_agent,
                ua_ch_platform=payload.ua_ch_platform,
                network_fingerprint=payload.network_fingerprint,
                event_timestamp_ms=payload.event_timestamp_ms,
                outcome="success",
                geo=HistoricalTrustGeo(
                    lat=payload.geo.lat, lon=payload.geo.lon, accuracy=payload.geo.accuracy
                )
                if payload.geo
                else None,
            ),
            update_history=True,
        )

    with perf.step("deep_ai_payload"):
        deep_ai = _build_deep_ai_payload(
            session_count,
            keyboard_result,
            mouse_result,
            include_vectors=payload.include_vectors,
        )
    deep_ai["revalidated"] = True
    if payload.verification:
        deep_ai["verification"] = payload.verification

    with perf.step("rehydrate_qdrant_vectors"):
        qdrant_status = _rehydrate_qdrant_vectors(db, org_id, workspace_id, user_id)

    output = {
        "kbio_sdk": {
            "user_id": user_id,
            "user_uuid": user_uuid,
            "session_id": payload.session_id,
            "session_pulse": payload.session_pulse,
            "org_id": org_id,
            "workspace_id": workspace_id,
            "session_count": session_count,
            "event": {
                "mode": payload.mode or "continuous",
                "action": payload.action,
            },
            "bot_checks": _normalize_bot_checks(bot_result),
            "historical_checks": history_result,
            "deep_ai": deep_ai,
            "ai_scores": {**ai_scores, "score_id": ai_score_id},
            "vector_store": qdrant_status,
        },
        "policy_checks": {},
    }

    with perf.step("persist_output"):
        output_id = _persist_output(
            db,
            session_id=payload.session_id,
            session_pulse=payload.session_pulse,
            org_id=org_id,
            workspace_id=workspace_id,
            user_id=user_id,
            output=output,
            perf=perf,
        )

    performance = perf.to_dict()
    response = {
        "output_id": output_id,
        "kbio_sdk": output["kbio_sdk"],
        "policy_checks": output["policy_checks"],
    }
    return _attach_performance(response, performance)


def _build_session_factory(db: Session) -> sessionmaker:
    return sessionmaker(bind=db.get_bind(), autoflush=False, autocommit=False)


def _with_session(session_factory: sessionmaker, fn, *args, **kwargs):
    session = session_factory()
    try:
        return fn(session, *args, **kwargs)
    finally:
        session.close()


def _rehydrate_qdrant_vectors_background(
    session_factory: sessionmaker,
    org_id: str,
    workspace_id: str,
    user_id: int,
    session_id: str,
    session_pulse: int | None,
) -> None:
    db = session_factory()
    try:
        result = _rehydrate_qdrant_vectors(db, org_id, workspace_id, user_id)
        logger.info(
            "sdk_decision qdrant async session_id=%s pulse=%s status=%s keyboard_upserts=%s mouse_upserts=%s",
            session_id,
            session_pulse,
            result.get("status"),
            result.get("keyboard_upserts"),
            result.get("mouse_upserts"),
        )
    finally:
        db.close()


def _persist_decision_artifacts_background(
    session_factory: sessionmaker,
    payload: SdkDecisionRequest,
    allow_vectors: bool,
) -> None:
    db = session_factory()
    try:
        _persist_decision_artifacts(db, payload, allow_vectors)
    finally:
        db.close()


def _persist_decision_artifacts(
    db: Session,
    payload: SdkDecisionRequest,
    allow_vectors: bool,
) -> None:
    org_id, workspace_id = _resolve_org_workspace(db, payload)
    user_id, _user_uuid, _user_key = _resolve_user_identity(
        db,
        payload,
        org_id=org_id,
        workspace_id=workspace_id,
    )
    session_count = _count_user_sessions(db, org_id, workspace_id, user_id)
    base_success = session_count <= DEEP_AI_REQUIRED_SESSIONS
    update_profiles = base_success

    bot_request = BotDetectionCallRequest(
        session_id=payload.session_id,
        session_pulse=payload.session_pulse,
        device_client_id=payload.device_client_id,
        org_id=org_id,
        workspace_id=workspace_id,
        user_id=user_id,
    )
    bot_result = evaluate_bot_detection_call(db, bot_request, persist=True)

    keyboard_request = KeyboardVectorRequest(
        session_id=payload.session_id,
        session_pulse=payload.session_pulse,
        org_id=org_id,
        workspace_id=workspace_id,
        user_id=user_id,
        vector_dim=256,
        update_profiles=update_profiles,
    )
    keyboard_result = compute_keyboard_vector(
        db, keyboard_request, defer_qdrant=True, persist=True
    )

    mouse_request = MouseVectorRequest(
        session_id=payload.session_id,
        session_pulse=payload.session_pulse,
        org_id=org_id,
        workspace_id=workspace_id,
        user_id=user_id,
        vector_dim=256,
        include_vector=True,
        update_profiles=update_profiles,
    )
    mouse_result = compute_mouse_vector(
        db, mouse_request, defer_qdrant=True, persist=True
    )

    if session_count <= DEEP_AI_REQUIRED_SESSIONS:
        ai_scores = _build_learning_ai_scores(
            bot_result,
            session_id=payload.session_id,
            session_pulse=payload.session_pulse,
            org_id=org_id,
            workspace_id=workspace_id,
            user_id=user_id,
        )
    else:
        ai_scores = compute_ai_scores(
            db,
            session_id=payload.session_id,
            session_pulse=payload.session_pulse,
            org_id=org_id,
            workspace_id=workspace_id,
            user_id=user_id,
            keyboard_vector_id=keyboard_result.get("vector_id"),
            mouse_vector_id=mouse_result.get("vector_id"),
            keyboard_bot_score=bot_result.get("bot_checks", {}).get("keyboard", {}).get("score", 0.0),
            mouse_bot_score=bot_result.get("bot_checks", {}).get("mouse", {}).get("score", 0.0),
            device_network_bot_score=bot_result.get("bot_checks", {})
            .get("device_network", {})
            .get("score", 0.0),
        )

    if allow_vectors and not base_success:
        if keyboard_result.get("vector_id"):
            update_keyboard_profiles(
                db,
                vector_id=keyboard_result["vector_id"],
                result=keyboard_result,
            )
        if mouse_result.get("vector_id"):
            update_mouse_profiles(
                db,
                mouse_request,
                mouse_result,
                vector_id=mouse_result["vector_id"],
            )
    if not allow_vectors:
        _purge_vector(db, KeyboardVector, keyboard_result.get("vector_id"))
        _purge_vector(db, MouseVector, mouse_result.get("vector_id"))

    evaluate_historical_trust(
        db,
        HistoricalTrustRequest(
            session_id=payload.session_id,
            session_pulse=payload.session_pulse,
            org_id=org_id,
            workspace_id=workspace_id,
            user_id=user_id,
            device_id=payload.device_client_id,
            ip=payload.ip,
            asn=payload.asn,
            timezone=payload.timezone,
            user_agent=payload.user_agent,
            ua_ch_platform=payload.ua_ch_platform,
            network_fingerprint=payload.network_fingerprint,
            event_timestamp_ms=payload.event_timestamp_ms,
            outcome=payload.outcome,
            geo=HistoricalTrustGeo(
                lat=payload.geo.lat, lon=payload.geo.lon, accuracy=payload.geo.accuracy
            )
            if payload.geo
            else None,
        ),
        update_history=allow_vectors,
        persist=True,
    )

    persist_ai_scores(
        db,
        session_id=payload.session_id,
        session_pulse=payload.session_pulse,
        org_id=org_id,
        workspace_id=workspace_id,
        user_id=user_id,
        scores=ai_scores,
    )

    qdrant_status = _rehydrate_qdrant_vectors(db, org_id, workspace_id, user_id)
    logger.info(
        "sdk_decision qdrant async session_id=%s pulse=%s status=%s keyboard_upserts=%s mouse_upserts=%s",
        payload.session_id,
        payload.session_pulse,
        qdrant_status.get("status"),
        qdrant_status.get("keyboard_upserts"),
        qdrant_status.get("mouse_upserts"),
    )


def _build_learning_ai_scores(
    bot_result: dict,
    *,
    session_id: str,
    session_pulse: int | None,
    org_id: str,
    workspace_id: str,
    user_id: int,
) -> dict:
    keyboard_bot_score = (
        bot_result.get("bot_checks", {}).get("keyboard", {}).get("score", 0.0)
    )
    mouse_bot_score = (
        bot_result.get("bot_checks", {}).get("mouse", {}).get("score", 0.0)
    )
    device_network_bot_score = (
        bot_result.get("bot_checks", {}).get("device_network", {}).get("score", 0.0)
    )
    overall_score_100 = max(
        float(keyboard_bot_score or 0.0),
        float(mouse_bot_score or 0.0),
        float(device_network_bot_score or 0.0),
    )
    overall_score = max(0.0, min(1.0, overall_score_100 / 100.0))
    return {
        "keyboard_bot_score": float(keyboard_bot_score or 0.0),
        "mouse_bot_score": float(mouse_bot_score or 0.0),
        "device_network_bot_score": float(device_network_bot_score or 0.0),
        "keyboard_behavior_score": 0.0,
        "mouse_behavior_score": 0.0,
        "behavioral_ensemble_score": 0.0,
        "behavioral_anomaly_score_100": 0.0,
        "behavioral_anomaly_level": "learning",
        "overall_score_100": float(overall_score_100),
        "overall_score": float(overall_score),
        "anomaly_level": "learning",
        "components": {
            "keyboard_profile_distance": None,
            "keyboard_cluster_distance": None,
            "mouse_profile_distance": None,
            "mouse_cluster_distance": None,
            "keyboard_behavior_confidence": 0.2,
            "mouse_behavior_confidence": 0.2,
            "ensemble_confidence": 0.2,
            "keyboard_neighbors": [],
            "mouse_neighbors": [],
        },
        "context": {
            "session_id": session_id,
            "session_pulse": session_pulse,
            "org_id": org_id,
            "workspace_id": workspace_id,
            "user_id": user_id,
        },
    }


def _build_keyboard_vector_stub(
    result: dict,
    *,
    org_id: str,
    workspace_id: str,
    user_id: int,
) -> object | None:
    vector = result.get("vector")
    if not isinstance(vector, list) or not vector:
        return None
    return SimpleNamespace(
        vector_json=vector,
        org_id=org_id,
        workspace_id=workspace_id,
        user_id=user_id,
        model_version=result.get("model_version"),
        feature_version=result.get("feature_version"),
        vector_dim=result.get("vector_dim"),
    )


def _build_mouse_vector_stub(
    result: dict,
    *,
    org_id: str,
    workspace_id: str,
    user_id: int,
) -> object | None:
    vector = result.get("vector")
    if not isinstance(vector, list) or not vector:
        return None
    return SimpleNamespace(
        vector=pack_vector(vector),
        org_id=org_id,
        workspace_id=workspace_id,
        user_id=user_id,
        model_version=result.get("model_version"),
        feature_version=result.get("feature_version"),
        vector_dim=result.get("vector_dim"),
    )


def _resolve_org_workspace(db: Session, payload: SdkDecisionRequest) -> tuple[str, str]:
    org_value = payload.org_id or payload.org_code
    workspace_value = payload.workspace_id or payload.workspace_code
    if not org_value or not workspace_value:
        raise ValueError("org_id/workspace_id or org_code/workspace_code required")
    return resolve_org_workspace_sync(
        db,
        org_value=org_value,
        workspace_value=workspace_value,
    )


def _resolve_user_identity(
    db: Session,
    payload: SdkDecisionRequest,
    *,
    org_id: str,
    workspace_id: str,
) -> tuple[int, str, str]:
    """Resolve numeric user id + user uuid + user key."""

    if payload.user_uuid:
        user = (
            db.execute(
                select(User).where(
                    User.user_uuid == payload.user_uuid,
                    User.org_id == org_id,
                    User.workspace_id == workspace_id,
                )
            )
            .scalars()
            .first()
        )
        if not user:
            raise ValueError("user_uuid not found")
        return user.id, user.user_uuid, user.user_id

    if payload.user_id is None:
        raise ValueError("user_id or user_uuid required for session count and deep AI checks")

    if isinstance(payload.user_id, int):
        user = db.get(User, payload.user_id)
        if not user:
            raise ValueError("user_id not found")
        if user.org_id != org_id or user.workspace_id != workspace_id:
            raise ValueError("user_id not in org/workspace")
        return user.id, user.user_uuid, user.user_id

    user_id_str = str(payload.user_id)
    if user_id_str.isdigit():
        user = db.get(User, int(user_id_str))
        if not user:
            raise ValueError("user_id not found")
        if user.org_id != org_id or user.workspace_id != workspace_id:
            raise ValueError("user_id not in org/workspace")
        return user.id, user.user_uuid, user.user_id

    user = (
        db.execute(
            select(User).where(
                User.user_id == user_id_str,
                User.org_id == org_id,
                User.workspace_id == workspace_id,
            )
        )
        .scalars()
        .first()
    )
    if not user:
        raise ValueError("user_id not found")
    return user.id, user.user_uuid, user.user_id


def _count_user_sessions(db: Session, org_id: str, workspace_id: str, user_id: int) -> int:
    count = (
        db.execute(
            select(func.count(SessionRecord.id)).where(
                SessionRecord.org_id == org_id,
                SessionRecord.workspace_id == workspace_id,
                SessionRecord.user_id == user_id,
            )
        )
        .scalars()
        .first()
    )
    return int(count or 0)


def _load_telemetry_batches(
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


def _latest_batch_timestamp(batches: list[TelemetryBatch]) -> datetime | None:
    timestamps = [batch.created_at for batch in batches if getattr(batch, "created_at", None)]
    return max(timestamps) if timestamps else None


def _load_cached_output(
    db: Session,
    *,
    session_id: str,
    session_pulse: int | None,
    org_id: str,
    workspace_id: str,
    user_id: int,
) -> SdkOutput | None:
    query = select(SdkOutput).where(
        SdkOutput.session_id == session_id,
        SdkOutput.org_id == org_id,
        SdkOutput.workspace_id == workspace_id,
        SdkOutput.user_id == user_id,
    )
    if session_pulse is None:
        query = query.where(SdkOutput.session_pulse.is_(None))
    else:
        query = query.where(SdkOutput.session_pulse == session_pulse)
    return db.execute(query.order_by(SdkOutput.created_at.desc())).scalars().first()


def _cached_output_is_fresh(
    output: SdkOutput,
    latest_batch_ts: object | None,
) -> bool:
    if latest_batch_ts is None:
        return True
    created_at = getattr(output, "created_at", None)
    if created_at is None:
        return False
    return created_at >= latest_batch_ts


def _output_includes_vectors(output: dict) -> bool:
    if not isinstance(output, dict):
        return False
    deep_ai = output.get("kbio_sdk", {}).get("deep_ai", {})
    keyboard = deep_ai.get("keyboard", {})
    mouse = deep_ai.get("mouse", {})
    return ("vector" in keyboard) or ("vector" in mouse)


def _load_cached_historical_trust(
    db: Session,
    *,
    org_id: str,
    workspace_id: str,
    user_id: int,
) -> dict | None:
    record = (
        db.execute(
            select(HistoricalTrustScore)
            .where(
                HistoricalTrustScore.org_id == org_id,
                HistoricalTrustScore.workspace_id == workspace_id,
                HistoricalTrustScore.user_id == user_id,
            )
            .order_by(HistoricalTrustScore.created_at.desc())
            .limit(1)
        )
        .scalars()
        .first()
    )
    if not record:
        return None
    return {
        "trust_score": float(record.score),
        "confidence": float(record.confidence),
        "status": "cached",
        "rule_flags": record.rule_flags_json or {},
        "components": record.components_json or {},
        "cached": True,
    }


def _build_historical_trust_stub() -> dict:
    return {
        "trust_score": 0.0,
        "confidence": 0.0,
        "status": "deferred",
        "rule_flags": {},
        "components": {
            "history_days": None,
            "history_ok": False,
            "pending": True,
        },
    }


def _normalize_bot_checks(bot_result: dict) -> dict:
    return {
        "status": bot_result.get("status"),
        "summary": bot_result.get("summary", {}),
        **(bot_result.get("bot_checks") or {}),
    }


def _build_deep_ai_payload(
    session_count: int,
    keyboard_result: dict,
    mouse_result: dict,
    *,
    include_vectors: bool,
) -> dict:
    remaining = max(0, DEEP_AI_REQUIRED_SESSIONS - session_count)
    learning = session_count <= DEEP_AI_REQUIRED_SESSIONS
    deep_ai_status = "learning" if learning else "clean"

    keyboard = _clean_vector_result(keyboard_result, include_vectors=include_vectors)
    mouse = _clean_vector_result(mouse_result, include_vectors=include_vectors)
    if not learning:
        keyboard.pop("learning", None)
        mouse.pop("learning", None)

    return {
        "status": deep_ai_status,
        "learning": learning,
        "sessions_required": DEEP_AI_REQUIRED_SESSIONS,
        "sessions_seen": session_count,
        "sessions_remaining": remaining,
        "keyboard": keyboard,
        "mouse": mouse,
    }


def _rehydrate_qdrant_vectors(db: Session, org_id: str, workspace_id: str, user_id: int) -> dict:
    if not settings.qdrant_enabled:
        return {"status": "disabled"}
    client = get_qdrant_client(settings)
    if client is None:
        return {"status": "not_configured"}
    try:
        ensure_collection(client, settings.qdrant_collection, vector_dim=256)
        keyboard_upserts = 0
        mouse_upserts = 0

        keyboard_rows = (
            db.query(KeyboardVector)
            .filter(KeyboardVector.org_id == org_id)
            .filter(KeyboardVector.workspace_id == workspace_id)
            .filter(KeyboardVector.user_id == user_id)
            .filter(KeyboardVector.vector_dim == 256)
            .filter(KeyboardVector.qdrant_id.is_(None))
            .all()
        )
        for record in keyboard_rows:
            vector = record.vector_json or []
            if not vector:
                continue
            point_id = upsert_vector(
                client=client,
                collection=settings.qdrant_collection,
                vector=vector,
                payload={
                    "vector_type": "keyboard",
                    "org_id": record.org_id,
                    "workspace_id": record.workspace_id,
                    "user_id": record.user_id,
                    "session_id": record.session_id,
                    "session_pulse": record.session_pulse,
                    "vector_dim": record.vector_dim,
                    "model_version": record.model_version,
                    "feature_version": record.feature_version,
                    "created_at": int(record.created_at.timestamp()) if record.created_at else None,
                },
                point_id=record.qdrant_id,
            )
            if record.qdrant_id != point_id:
                record.qdrant_id = point_id
            keyboard_upserts += 1

        mouse_rows = (
            db.query(MouseVector)
            .filter(MouseVector.org_id == org_id)
            .filter(MouseVector.workspace_id == workspace_id)
            .filter(MouseVector.user_id == user_id)
            .filter(MouseVector.vector_dim == 256)
            .filter(MouseVector.qdrant_id.is_(None))
            .all()
        )
        for record in mouse_rows:
            vector = unpack_vector(record.vector)
            if not vector:
                continue
            point_id = upsert_vector(
                client=client,
                collection=settings.qdrant_collection,
                vector=vector,
                payload={
                    "vector_type": "mouse",
                    "org_id": record.org_id,
                    "workspace_id": record.workspace_id,
                    "user_id": record.user_id,
                    "session_id": record.session_id,
                    "vector_dim": record.vector_dim,
                    "model_version": record.model_version,
                    "feature_version": record.feature_version,
                    "profile_scope": record.profile_scope,
                    "day_type": record.day_type,
                    "time_bucket": record.time_bucket,
                    "created_at": int(record.created_at.timestamp()) if record.created_at else None,
                },
                point_id=record.qdrant_id,
            )
            if record.qdrant_id != point_id:
                record.qdrant_id = point_id
            mouse_upserts += 1

        if keyboard_upserts or mouse_upserts:
            db.commit()

        return {
            "status": "ok",
            "keyboard_upserts": keyboard_upserts,
            "mouse_upserts": mouse_upserts,
        }
    except Exception as exc:
        return {"status": "error", "error": str(exc)}


def _purge_vector(db: Session, model, vector_id: int | None) -> None:
    if not vector_id:
        return
    record = db.get(model, vector_id)
    if not record:
        return
    if getattr(record, "qdrant_id", None):
        client = get_qdrant_client(settings)
        if client is not None:
            try:
                delete_point(
                    client=client,
                    collection=settings.qdrant_collection,
                    point_id=record.qdrant_id,
                )
            except Exception:
                pass
    db.delete(record)
    db.commit()


def _mark_vector_skipped(result: dict) -> None:
    result["status"] = "skipped"
    result["vector_id"] = None
    components = result.get("components") or {}
    components["gated"] = True
    result["components"] = components


def _clean_vector_result(result: dict, *, include_vectors: bool) -> dict:
    cleaned: dict[str, Any] = dict(result)
    if not include_vectors:
        cleaned.pop("vector", None)
    return cleaned


def _persist_output(
    db: Session,
    *,
    session_id: str,
    session_pulse: int | None,
    org_id: str,
    workspace_id: str,
    user_id: int,
    output: dict,
    perf: _PerfTracker | None = None,
) -> int:
    record = SdkOutput(
        session_id=session_id,
        session_pulse=session_pulse,
        output_payload=output,
        org_id=org_id,
        workspace_id=workspace_id,
        user_id=user_id,
    )
    add_start = perf_counter()
    db.add(record)
    if perf is not None:
        perf.record("persist_output_add", (perf_counter() - add_start) * 1000)
    flush_start = perf_counter()
    db.flush()
    if perf is not None:
        perf.record("persist_output_flush", (perf_counter() - flush_start) * 1000)
    commit_start = perf_counter()
    db.commit()
    if perf is not None:
        perf.record("persist_output_commit", (perf_counter() - commit_start) * 1000)
    return record.id
