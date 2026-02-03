"""High-level API flow integration tests."""

from __future__ import annotations

import unittest

from backend.tests._utils import ApiTestBase


class ApiFlowTests(ApiTestBase, unittest.TestCase):
    """Exercise a full API flow across entities."""

    def test_full_flow(self) -> None:
        ctx = self.create_context()
        self.create_user_uuid(ctx.user_id)
        self.create_device(ctx.org_id, ctx.workspace_id)
        session = self.create_session(ctx.org_id, ctx.workspace_id, ctx.user_id)
        self.create_session_pulse(session["id"])
        api_key = self.create_api_key(ctx.org_id, ctx.workspace_id)
        self.assertIn("api_key_plaintext", api_key)
        self.create_audit_log(ctx.org_id, ctx.workspace_id, ctx.user_id)
        self.create_metrics_event(ctx.org_id, ctx.workspace_id)
        self.create_log_entry(ctx.org_id, ctx.workspace_id)


if __name__ == "__main__":
    unittest.main()
