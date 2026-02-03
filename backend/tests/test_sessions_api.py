"""Session API integration tests."""

from __future__ import annotations

import unittest

from backend.tests._utils import ApiTestBase


class SessionApiTests(ApiTestBase, unittest.TestCase):
    """Validate session endpoints and error scenarios."""

    def test_create_session_success(self) -> None:
        ctx = self.create_context()
        response = self.client.post(
            "/v1/sessions",
            json={
                "session_id": "sess-200",
                "user_id": ctx.user_id,
                "org_id": ctx.org_id,
                "workspace_id": ctx.workspace_id,
                "session_metadata": {"app_version": "2.0"},
            },
        )
        self.assertEqual(response.status_code, 201)

    def test_session_unique_per_workspace(self) -> None:
        ctx = self.create_context()
        self.create_session(ctx.org_id, ctx.workspace_id, ctx.user_id, session_id="dup-sess")
        response = self.client.post(
            "/v1/sessions",
            json={
                "session_id": "dup-sess",
                "user_id": ctx.user_id,
                "org_id": ctx.org_id,
                "workspace_id": ctx.workspace_id,
                "session_metadata": {},
            },
        )
        self.assertEqual(response.status_code, 409)

    def test_get_session_not_found(self) -> None:
        response = self.client.get("/v1/sessions/9999")
        self.assertEqual(response.status_code, 404)

    def test_update_session_not_found(self) -> None:
        response = self.client.put("/v1/sessions/9999", json={"session_metadata": {"x": 1}})
        self.assertEqual(response.status_code, 404)

    def test_delete_session_not_found(self) -> None:
        response = self.client.delete("/v1/sessions/9999")
        self.assertEqual(response.status_code, 404)

    def test_create_session_validation_error(self) -> None:
        response = self.client.post("/v1/sessions", json={"session_id": "missing"})
        self.assertEqual(response.status_code, 422)


if __name__ == "__main__":
    unittest.main()
