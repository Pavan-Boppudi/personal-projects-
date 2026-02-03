"""Log entry API integration tests."""

from __future__ import annotations

import unittest

from backend.tests._utils import ApiTestBase


class LogEntryApiTests(ApiTestBase, unittest.TestCase):
    """Validate log entry endpoints and error scenarios."""

    def test_create_log_entry_success(self) -> None:
        ctx = self.create_context()
        response = self.client.post(
            "/v1/log-entries",
            json={
                "level": "INFO",
                "message": "hello",
                "context": {"trace": "abc"},
                "org_id": ctx.org_id,
                "workspace_id": ctx.workspace_id,
            },
        )
        self.assertEqual(response.status_code, 201)

    def test_create_log_entry_invalid_fk(self) -> None:
        response = self.client.post(
            "/v1/log-entries",
            json={
                "level": "INFO",
                "message": "hello",
                "context": {},
                "org_id": 9999,
                "workspace_id": 9999,
            },
        )
        self.assertEqual(response.status_code, 409)

    def test_get_log_entry_not_found(self) -> None:
        response = self.client.get("/v1/log-entries/9999")
        self.assertEqual(response.status_code, 404)

    def test_delete_log_entry_not_found(self) -> None:
        response = self.client.delete("/v1/log-entries/9999")
        self.assertEqual(response.status_code, 404)

    def test_create_log_entry_validation_error(self) -> None:
        response = self.client.post("/v1/log-entries", json={"level": "INFO"})
        self.assertEqual(response.status_code, 422)


if __name__ == "__main__":
    unittest.main()
