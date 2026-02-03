"""Audit log API integration tests."""

from __future__ import annotations

import unittest

from backend.tests._utils import ApiTestBase


class AuditLogApiTests(ApiTestBase, unittest.TestCase):
    """Validate audit log endpoints and error scenarios."""

    def test_create_audit_log_success(self) -> None:
        ctx = self.create_context()
        response = self.client.post(
            "/v1/audit-logs",
            json={
                "action": "create",
                "entity_type": "workspace",
                "entity_id": str(ctx.workspace_id),
                "metadata": {"source": "test"},
                "org_id": ctx.org_id,
                "workspace_id": ctx.workspace_id,
                "actor_user_id": ctx.user_id,
            },
        )
        self.assertEqual(response.status_code, 201)

    def test_create_audit_log_invalid_fk(self) -> None:
        response = self.client.post(
            "/v1/audit-logs",
            json={
                "action": "create",
                "entity_type": "workspace",
                "entity_id": "123",
                "metadata": {},
                "org_id": 9999,
                "workspace_id": 9999,
            },
        )
        self.assertEqual(response.status_code, 409)

    def test_get_audit_log_not_found(self) -> None:
        response = self.client.get("/v1/audit-logs/9999")
        self.assertEqual(response.status_code, 404)

    def test_delete_audit_log_not_found(self) -> None:
        response = self.client.delete("/v1/audit-logs/9999")
        self.assertEqual(response.status_code, 404)

    def test_create_audit_log_validation_error(self) -> None:
        response = self.client.post("/v1/audit-logs", json={"action": "missing"})
        self.assertEqual(response.status_code, 422)


if __name__ == "__main__":
    unittest.main()
