"""Store tests: tenant scoping."""

from __future__ import annotations

import time
import unittest

from backend.domain.analysis._00_types import AnalysisInputRef, AnalysisRecord
from backend.domain.analysis._10_store import InMemoryAnalysisStore
from backend.domain.errors._00_api_error import ApiError


class TestStoreTenantScoped(unittest.TestCase):
    def test_get_blocks_other_tenant(self) -> None:
        s = InMemoryAnalysisStore()
        rec = AnalysisRecord(
            analysis_id="a1",
            tenant_id="t1",
            workflow_id="w1",
            status="queued",
            created_at_unix=time.time(),
            updated_at_unix=time.time(),
            input_ref=AnalysisInputRef(
                source="upload",
                filename="f",
                content_type=None,
                stored_path="/tmp/x",
                context=None,
            ),
        )
        s.create(rec)
        with self.assertRaises(ApiError) as ctx:
            s.get(analysis_id="a1", tenant_id="t2")
        self.assertEqual(ctx.exception.http_status, 404)

