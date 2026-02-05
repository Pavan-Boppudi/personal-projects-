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
        if rec.workflow_id == "all":
            results: dict[str, dict] = {}
            workflow_summary: dict[str, dict] = {}
            for workflow_id in _ALL_WORKFLOWS:
                cfg = config_store.get(tenant_id=rec.tenant_id, workflow_id=workflow_id)
                cfg_version = config_store.version(tenant_id=rec.tenant_id, workflow_id=workflow_id)
                res = run_analysis_pipeline(
                    image_bytes=image_bytes,
                    config_version=cfg_version,
                    config=cfg,
                    workflow_id=workflow_id,
                    filename=rec.input_ref.filename,
                )
                enriched = {**res, "workflow_id": workflow_id}
                results[workflow_id] = enriched
                decision = res.get("decision") or {}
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
            result = primary
        else:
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
