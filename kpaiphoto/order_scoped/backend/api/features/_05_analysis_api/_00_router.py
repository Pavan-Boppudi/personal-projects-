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
    workflow_id = request.headers.get("x-workflow-id") or "default"
    return tenant_id, workflow_id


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
        context = parse_context_json(raw=form.get("context"), max_bytes=settings.MAX_CONTEXT_BYTES)  # type: ignore[arg-type]
        facts = validate_upload_bytes(
            image_bytes=image_bytes,
            max_bytes=settings.MAX_UPLOAD_BYTES,
            max_pixels=settings.MAX_IMAGE_PIXELS,
            max_dimension=settings.MAX_IMAGE_DIMENSION,
        )
        filename = getattr(upload, "filename", None) or f"upload.{facts['container']}"  # type: ignore[union-attr]
        input_ref = _persist_input(
            analysis_id=analysis_id,
            source="upload",
            filename=filename,
            content_type=getattr(upload, "content_type", None),  # type: ignore[union-attr]
            image_bytes=image_bytes,
            context=context,
            data_dir=settings.DATA_DIR,
        )
    elif content_type.startswith("application/json"):
        data = await request.json()
        image_url = str(data.get("image_url") or "").strip()
        if not image_url:
            raise ApiError(http_status=400, error_code=codes.MISSING_IMAGE_FIELD, message="Missing field: image_url.")
        if not settings.URL_INGESTION_ENABLED:
            raise ApiError(http_status=400, error_code=codes.URL_INGESTION_DISABLED, message="URL ingestion is disabled.")

        context_obj = data.get("context")
        if context_obj is None:
            context = None
        elif not isinstance(context_obj, dict):
            raise ApiError(http_status=400, error_code=codes.INVALID_CONTEXT_JSON, message="Context must be a JSON object.")
        else:
            # Bound JSON size deterministically by encoding.
            raw = __json_bytes(context_obj)
            if len(raw) > settings.MAX_CONTEXT_BYTES:
                raise ApiError(http_status=400, error_code=codes.CONTEXT_TOO_LARGE, message="Context is too large.")
            context = context_obj

        image_bytes = fetch_image_by_url(
            url=image_url,
            https_only=settings.URL_INGESTION_HTTPS_ONLY,
            block_private_ips=settings.URL_INGESTION_BLOCK_PRIVATE_IPS,
            max_bytes=settings.URL_INGESTION_MAX_BYTES,
            max_redirects=settings.URL_INGESTION_MAX_REDIRECTS,
            timeout_seconds=settings.URL_INGESTION_TIMEOUT_SECONDS,
        )
        facts = validate_upload_bytes(
            image_bytes=image_bytes,
            max_bytes=settings.MAX_UPLOAD_BYTES,
            max_pixels=settings.MAX_IMAGE_PIXELS,
            max_dimension=settings.MAX_IMAGE_DIMENSION,
        )
        filename = Path(image_url).name or f"url.{facts['container']}"
        input_ref = _persist_input(
            analysis_id=analysis_id,
            source="url",
            filename=filename,
            content_type=None,
            image_bytes=image_bytes,
            context=context,
            data_dir=settings.DATA_DIR,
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

    if settings.ANALYSIS_EXECUTION_MODE == "sync":
        cfg_store = _config_store_from_app(request)
        cfg = cfg_store.get(tenant_id=tenant_id, workflow_id=workflow_id)
        cfg_version = cfg_store.version(tenant_id=tenant_id, workflow_id=workflow_id)
        result = run_analysis_pipeline(
            image_bytes=image_bytes,
            config_version=cfg_version,
            config=cfg,
            workflow_id=workflow_id,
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
