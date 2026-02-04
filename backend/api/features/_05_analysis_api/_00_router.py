"""Analysis intake + polling routes."""

from __future__ import annotations

import time
import uuid
from pathlib import Path
from typing import Any

from fastapi import APIRouter, Request, Query
from fastapi.responses import JSONResponse

from backend.api.core._00_settings import get_settings
from backend.domain.analysis._00_types import AnalysisInputRef, AnalysisRecord
from backend.domain.analysis._10_store import InMemoryAnalysisStore
from backend.domain.config._10_store import InMemoryConfigStore
from backend.domain.errors._00_api_error import ApiError
from backend.domain.errors import _10_error_codes as codes
from backend.domain.intake._00_context import parse_context_json
from backend.domain.intake._10_upload_validation import validate_upload_bytes
from backend.domain.intake._20_url_fetch import fetch_image_by_url
from backend.domain.pipeline._00_run import run_analysis_pipeline


router = APIRouter(tags=["analyses"])


def _tenant_and_workflow(request: Request) -> tuple[str, str]:
    tenant_id = request.headers.get("x-tenant-id") or "dev"
    workflow_id = request.headers.get("x-workflow-id") or "all"
    return tenant_id, workflow_id


_ALL_WORKFLOWS = ("ai_generated", "ai_edited", "photo_of_photo")
_MIN_SUSPICIOUS_RISK = {
    "ai_edited": 0.65,
    "photo_of_photo": 0.7,
}


def _select_primary_workflow(results: dict[str, dict]) -> str:
    severity = {
        "likely_tampered": 3,
        "suspicious": 2,
        "no_strong_signal": 1,
        "insufficient_evidence": 0,
    }

    def _score(item: tuple[str, dict]) -> tuple[int, float]:
        workflow_id, res = item
        decision = res.get("decision") or {}
        label = str(decision.get("label") or "")
        sev = severity.get(label, 0)
        risk = decision.get("risk_score")
        try:
            risk_val = float(risk) if risk is not None else 0.0
        except Exception:  # noqa: BLE001
            risk_val = 0.0
        min_risk = _MIN_SUSPICIOUS_RISK.get(workflow_id)
        if label == "suspicious" and min_risk is not None and risk_val < min_risk:
            sev = 0
        return sev, risk_val

    scored = {wid: _score((wid, item)) for wid, item in results.items()}
    max_sev = max((sev for sev, _ in scored.values()), default=0)
    if max_sev < 2 and "ai_generated" in results:
        return "ai_generated"
    return max(scored.items(), key=lambda item: item[1])[0]


def _run_all_workflows(
    *,
    tenant_id: str,
    image_bytes: bytes,
    filename: str,
    cfg_store: InMemoryConfigStore,
) -> dict:
    results: dict[str, dict] = {}
    workflow_summary: dict[str, dict] = {}
    for workflow_id in _ALL_WORKFLOWS:
        cfg = cfg_store.get(tenant_id=tenant_id, workflow_id=workflow_id)
        cfg_version = cfg_store.version(tenant_id=tenant_id, workflow_id=workflow_id)
        result = run_analysis_pipeline(
            image_bytes=image_bytes,
            config_version=cfg_version,
            config=cfg,
            workflow_id=workflow_id,
            filename=filename,
        )
        enriched = {**result, "workflow_id": workflow_id}
        results[workflow_id] = enriched
        decision = result.get("decision") or {}
        workflow_summary[workflow_id] = {
            "label": decision.get("label"),
            "risk_score": decision.get("risk_score"),
            "recommended_action": decision.get("recommended_action"),
            "confidence": decision.get("confidence"),
        }

    primary_id = _select_primary_workflow(results)
    primary = dict(results[primary_id])
    primary["primary_workflow_id"] = primary_id
    primary["workflow_summary"] = workflow_summary
    primary["workflow_results"] = results
    return primary


@router.post("/analyses")
async def create_analysis(request: Request) -> dict[str, Any]:
    settings = get_settings()
    tenant_id, workflow_id = _tenant_and_workflow(request)

    content_type = (request.headers.get("content-type") or "").lower()
    analysis_id = str(uuid.uuid4())

    if content_type.startswith("multipart/form-data"):
        form = await request.form()
        upload = form.get("image")
        if upload is None:
            raise ApiError(http_status=400, error_code=codes.MISSING_IMAGE_FIELD, message="Missing multipart field: image.")
        # UploadFile from Starlette; avoid importing type to keep module small.
        image_bytes = await upload.read()  # type: ignore[union-attr]
        context = parse_context_json(raw=form.get("context"), max_bytes=settings.max_context_bytes)  # type: ignore[arg-type]
        facts = validate_upload_bytes(
            image_bytes=image_bytes,
            max_bytes=settings.max_upload_bytes,
            max_pixels=settings.max_image_pixels,
            max_dimension=settings.max_image_dimension,
        )
        filename = getattr(upload, "filename", None) or f"upload.{facts['container']}"  # type: ignore[union-attr]
        input_ref = _persist_input(
            analysis_id=analysis_id,
            source="upload",
            filename=filename,
            content_type=getattr(upload, "content_type", None),  # type: ignore[union-attr]
            image_bytes=image_bytes,
            context=context,
            data_dir=settings.data_dir,
        )
    elif content_type.startswith("application/json"):
        data = await request.json()
        image_url = str(data.get("image_url") or "").strip()
        if not image_url:
            raise ApiError(http_status=400, error_code=codes.MISSING_IMAGE_FIELD, message="Missing field: image_url.")
        if not settings.url_ingestion_enabled:
            raise ApiError(http_status=400, error_code=codes.URL_INGESTION_DISABLED, message="URL ingestion is disabled.")

        context_obj = data.get("context")
        if context_obj is None:
            context = None
        elif not isinstance(context_obj, dict):
            raise ApiError(http_status=400, error_code=codes.INVALID_CONTEXT_JSON, message="Context must be a JSON object.")
        else:
            # Bound JSON size deterministically by encoding.
            raw = __json_bytes(context_obj)
            if len(raw) > settings.max_context_bytes:
                raise ApiError(http_status=400, error_code=codes.CONTEXT_TOO_LARGE, message="Context is too large.")
            context = context_obj

        image_bytes = fetch_image_by_url(
            url=image_url,
            https_only=settings.url_ingestion_https_only,
            block_private_ips=settings.url_ingestion_block_private_ips,
            max_bytes=settings.url_ingestion_max_bytes,
            max_redirects=settings.url_ingestion_max_redirects,
            timeout_seconds=settings.url_ingestion_timeout_seconds,
        )
        facts = validate_upload_bytes(
            image_bytes=image_bytes,
            max_bytes=settings.max_upload_bytes,
            max_pixels=settings.max_image_pixels,
            max_dimension=settings.max_image_dimension,
        )
        filename = Path(image_url).name or f"url.{facts['container']}"
        input_ref = _persist_input(
            analysis_id=analysis_id,
            source="url",
            filename=filename,
            content_type=None,
            image_bytes=image_bytes,
            context=context,
            data_dir=settings.data_dir,
        )
    else:
        raise ApiError(
            http_status=415,
            error_code=codes.INVALID_CONTENT_TYPE,
            message="Use multipart/form-data (upload) or application/json (url).",
        )

    record = AnalysisRecord(
        analysis_id=analysis_id,
        tenant_id=tenant_id,
        workflow_id=workflow_id,
        status="queued",
        created_at_unix=time.time(),
        updated_at_unix=time.time(),
        input_ref=input_ref,
    )

    store = _store_from_app(request)
    store.create(record)

    if settings.analysis_execution_mode == "sync":
        cfg_store = _config_store_from_app(request)
        if workflow_id == "all":
            result = _run_all_workflows(
                tenant_id=tenant_id,
                image_bytes=image_bytes,
                filename=filename,
                cfg_store=cfg_store,
            )
        else:
            cfg = cfg_store.get(tenant_id=tenant_id, workflow_id=workflow_id)
            cfg_version = cfg_store.version(tenant_id=tenant_id, workflow_id=workflow_id)
            result = run_analysis_pipeline(
                image_bytes=image_bytes,
                config_version=cfg_version,
                config=cfg,
                workflow_id=workflow_id,
                filename=filename,
            )
        store.set_result(analysis_id=analysis_id, tenant_id=tenant_id, result=result)
        rec = store.get(analysis_id=analysis_id, tenant_id=tenant_id)
        return _record_response(request, rec)

    worker = getattr(request.app.state, "analysis_worker", None)
    if worker is None:
        raise ApiError(http_status=503, error_code=codes.QUEUE_UNAVAILABLE, message="Queue unavailable.")
    worker.enqueue(analysis_id)

    rec = store.get(analysis_id=analysis_id, tenant_id=tenant_id)
    return JSONResponse(status_code=202, content=_record_response(request, rec))


@router.get("/analyses/{analysis_id}")
def get_analysis(analysis_id: str, request: Request) -> dict[str, Any]:
    tenant_id, _ = _tenant_and_workflow(request)
    store = _store_from_app(request)
    rec = store.get(analysis_id=analysis_id, tenant_id=tenant_id)
    return _record_response(request, rec)


@router.get("/analyses/{analysis_id}/wait")
def wait_for_analysis(
    analysis_id: str,
    request: Request,
    timeout_ms: int = Query(default=25_000, ge=1, le=120_000),
    poll_ms: int = Query(default=250, ge=50, le=2000),
) -> JSONResponse:
    tenant_id, _ = _tenant_and_workflow(request)
    store = _store_from_app(request)
    deadline = time.time() + (timeout_ms / 1000.0)

    while time.time() < deadline:
        rec = store.get(analysis_id=analysis_id, tenant_id=tenant_id)
        if rec.status in ("completed", "failed"):
            return JSONResponse(status_code=200, content=_record_response(request, rec))
        time.sleep(poll_ms / 1000.0)

    rec = store.get(analysis_id=analysis_id, tenant_id=tenant_id)
    return JSONResponse(status_code=202, content=_record_response(request, rec))


def _record_response(request: Request, rec: AnalysisRecord, http_status: int = 200) -> dict[str, Any]:
    _ = http_status
    return {
        "analysis_id": rec.analysis_id,
        "status": rec.status,
        "request_id": getattr(getattr(request, "state", None), "request_id", None),
        "created_at_unix": rec.created_at_unix,
        "updated_at_unix": rec.updated_at_unix,
        "result": rec.result,
        "failure": rec.failure,
    }


def _persist_input(
    *,
    analysis_id: str,
    source: str,
    filename: str,
    content_type: str | None,
    image_bytes: bytes,
    context: dict | None,
    data_dir: str,
) -> AnalysisInputRef:
    base = Path(data_dir) / "uploads"
    base.mkdir(parents=True, exist_ok=True)
    path = base / f"{analysis_id}.bin"
    path.write_bytes(image_bytes)
    return AnalysisInputRef(
        source=source,  # type: ignore[arg-type]
        filename=filename,
        content_type=content_type,
        stored_path=str(path),
        context=context,
    )


def _store_from_app(request: Request) -> InMemoryAnalysisStore:
    store = getattr(request.app.state, "analysis_store", None)
    if store is None:
        raise ApiError(http_status=503, error_code=codes.ANALYSIS_FAILED, message="Analysis store unavailable.")
    return store


def _config_store_from_app(request: Request) -> InMemoryConfigStore:
    store = getattr(request.app.state, "config_store", None)
    if store is None:
        raise ApiError(http_status=503, error_code=codes.ANALYSIS_FAILED, message="Config store unavailable.")
    return store


def __json_bytes(obj: dict) -> bytes:
    # Stable encoding: deterministic ordering for config/versioning semantics.
    import json

    return json.dumps(obj, sort_keys=True, separators=(",", ":")).encode("utf-8")
