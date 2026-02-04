"""Image upload + processing routes."""

from __future__ import annotations

from fastapi import APIRouter, File, HTTPException, UploadFile

from backend.api.core._00_settings import get_settings
from backend.api.features._04_image_pipeline._10_models import ProcessImageResponse
from backend.api.features._04_image_pipeline._20_pipeline import run_image_pipeline


router = APIRouter(tags=["images"])


@router.post("/images/process", response_model=ProcessImageResponse)
async def process_image(file: UploadFile = File(...)) -> ProcessImageResponse:
    """Upload an image and run the processing pipeline sequentially.

This endpoint is intentionally synchronous for now:
- Simpler local dev/testing.
- Deterministic "step by step" output.

If the pipeline becomes slow, move execution to a background worker and return a job id.
"""
    settings = get_settings()

    body = await file.read()
    if not body:
        raise HTTPException(status_code=400, detail="Empty upload.")
    if len(body) > settings.MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=413,
            detail=f"Upload too large (max {settings.MAX_UPLOAD_BYTES} bytes).",
        )

    result = run_image_pipeline(
        image_bytes=body,
        filename=file.filename or "upload",
        content_type=file.content_type,
    )
    return ProcessImageResponse(**result)

