"""Image processing pipeline orchestrator."""

from __future__ import annotations

import time

from backend.api.features._04_image_pipeline._30_steps._01_basic_metadata._00_step import basic_metadata_step
from backend.api.features._04_image_pipeline._30_steps._02_sha256._00_step import sha256_step
from backend.api.features._04_image_pipeline._30_steps._03_image_sanity._00_step import image_sanity_step
from backend.api.features._04_image_pipeline._30_steps._04_examination_tools._00_step import (
    examination_tools_step,
)
from backend.api.features._04_image_pipeline._30_steps._05_forensic_signals._00_step import (
    forensic_signals_step,
)
from backend.api.features._04_image_pipeline._30_steps._06_metadata_analysis._00_step import (
    metadata_analysis_step,
)
from backend.api.features._04_image_pipeline._30_steps._07_model_inference._00_step import (
    model_inference_step,
)


def run_image_pipeline(*, image_bytes: bytes, filename: str, content_type: str | None) -> dict:
    """Run the pipeline sequentially and return a response-shaped dict."""
    steps_out: list[dict] = []
    timings_ms: dict[str, float] = {}

    # Keep this list ordered; each step is small and single-purpose.
    for step in (
        basic_metadata_step,
        sha256_step,
        image_sanity_step,
        examination_tools_step,
        forensic_signals_step,
        metadata_analysis_step,
        model_inference_step,
    ):
        start = time.perf_counter()
        out = step(image_bytes=image_bytes, filename=filename, content_type=content_type)
        duration = (time.perf_counter() - start) * 1000
        step_name = out.get("name") or step.__name__
        timings_ms[step_name] = round(duration, 2)
        steps_out.append(out)

    return {
        "filename": filename,
        "content_type": content_type,
        "size_bytes": len(image_bytes),
        "steps": steps_out,
        "timings_ms": timings_ms,
    }
