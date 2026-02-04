"""Thread-safe in-memory analysis store."""

from __future__ import annotations

import time
from threading import Lock

from backend.domain.analysis._00_types import AnalysisRecord
from backend.domain.errors._00_api_error import ApiError
from backend.domain.errors import _10_error_codes as codes


class InMemoryAnalysisStore:
    def __init__(self) -> None:
        self._lock = Lock()
        self._records: dict[str, AnalysisRecord] = {}

    def create(self, record: AnalysisRecord) -> None:
        with self._lock:
            self._records[record.analysis_id] = record

    def get(self, *, analysis_id: str, tenant_id: str) -> AnalysisRecord:
        with self._lock:
            rec = self._records.get(analysis_id)
        if rec is None or rec.tenant_id != tenant_id:
            raise ApiError(http_status=404, error_code=codes.ANALYSIS_NOT_FOUND, message="Analysis not found.")
        return rec

    def get_any(self, *, analysis_id: str) -> AnalysisRecord | None:
        with self._lock:
            return self._records.get(analysis_id)

    def set_status(self, *, analysis_id: str, tenant_id: str, status: str) -> None:
        with self._lock:
            rec = self._records.get(analysis_id)
            if rec is None or rec.tenant_id != tenant_id:
                return
            rec.status = status  # type: ignore[assignment]
            rec.updated_at_unix = time.time()

    def set_result(self, *, analysis_id: str, tenant_id: str, result: dict) -> None:
        with self._lock:
            rec = self._records.get(analysis_id)
            if rec is None or rec.tenant_id != tenant_id:
                return
            rec.result = result
            rec.status = "completed"  # type: ignore[assignment]
            rec.updated_at_unix = time.time()

    def set_failure(self, *, analysis_id: str, tenant_id: str, failure: dict) -> None:
        with self._lock:
            rec = self._records.get(analysis_id)
            if rec is None or rec.tenant_id != tenant_id:
                return
            rec.failure = failure
            rec.status = "failed"  # type: ignore[assignment]
            rec.updated_at_unix = time.time()
