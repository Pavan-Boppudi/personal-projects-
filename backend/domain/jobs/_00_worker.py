"""In-process analysis worker."""

from __future__ import annotations

import queue
from dataclasses import dataclass
import logging
import time
from threading import Event, Thread
from typing import Callable

from backend.domain.analysis._10_store import InMemoryAnalysisStore
from backend.domain.config._10_store import InMemoryConfigStore
from backend.domain.pipeline._00_run import run_analysis_pipeline


@dataclass(frozen=True)
class WorkerHandles:
    enqueue: Callable[[str], None]
    stop: Callable[[], None]


def start_inprocess_worker(
    *,
    store: InMemoryAnalysisStore,
    config_store: InMemoryConfigStore,
) -> WorkerHandles:
    q: queue.Queue[str] = queue.Queue()
    stop_event = Event()
    logger = logging.getLogger(__name__)

    def enqueue(analysis_id: str) -> None:
        logger.info("analysis_enqueued", extra={"analysis_id": analysis_id})
        q.put_nowait(analysis_id)

    def loop() -> None:
        while not stop_event.is_set():
            try:
                analysis_id = q.get(timeout=0.2)
            except queue.Empty:
                continue
            _run_one(analysis_id=analysis_id, store=store, config_store=config_store, logger=logger)
            q.task_done()

    t = Thread(target=loop, name="analysis-worker", daemon=True)
    t.start()

    def stop() -> None:
        stop_event.set()
        t.join(timeout=2.0)

    return WorkerHandles(enqueue=enqueue, stop=stop)


def _run_one(
    *,
    analysis_id: str,
    store: InMemoryAnalysisStore,
    config_store: InMemoryConfigStore,
    logger: logging.Logger,
) -> None:
    # Worker is in-process; a production implementation should be idempotent.
    # For now, rely on single execution per id.
    rec = store.get_any(analysis_id=analysis_id)
    if rec is None:
        return

    store.set_status(analysis_id=analysis_id, tenant_id=rec.tenant_id, status="running")
    start = time.perf_counter()
    logger.info("analysis_started", extra={"analysis_id": analysis_id, "tenant_id": rec.tenant_id})
    try:
        image_bytes = open(rec.input_ref.stored_path, "rb").read()
        cfg = config_store.get(tenant_id=rec.tenant_id, workflow_id=rec.workflow_id)
        cfg_version = config_store.version(tenant_id=rec.tenant_id, workflow_id=rec.workflow_id)
        result = run_analysis_pipeline(
            image_bytes=image_bytes,
            config_version=cfg_version,
            config=cfg,
            workflow_id=rec.workflow_id,
            filename=rec.input_ref.filename,
        )
        store.set_result(analysis_id=analysis_id, tenant_id=rec.tenant_id, result=result)
        duration_ms = (time.perf_counter() - start) * 1000
        logger.info(
            "analysis_completed",
            extra={"analysis_id": analysis_id, "tenant_id": rec.tenant_id, "duration_ms": round(duration_ms, 2)},
        )
    except Exception as e:  # noqa: BLE001 - worker boundary
        store.set_failure(
            analysis_id=analysis_id,
            tenant_id=rec.tenant_id,
            failure={"error_code": "ANALYSIS_FAILED", "message": "Analysis failed."},
        )
        duration_ms = (time.perf_counter() - start) * 1000
        logger.exception(
            "analysis_failed",
            extra={"analysis_id": analysis_id, "tenant_id": rec.tenant_id, "duration_ms": round(duration_ms, 2)},
        )
