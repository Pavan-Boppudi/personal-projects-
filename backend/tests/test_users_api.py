"""User API integration tests."""

from __future__ import annotations

import unittest

from backend.tests._utils import ApiTestBase


class UserApiTests(ApiTestBase, unittest.TestCase):
    """Validate user endpoints and error scenarios."""

    def test_create_user_success(self) -> None:
        ctx = self.create_context()
        response = self.client.post(
            "/v1/users",
            json={
                "user_id": "user-100",
                "display_name": "User 100",
                "org_id": ctx.org_id,
                "workspace_id": ctx.workspace_id,
            },
        )
        self.assertEqual(response.status_code, 201)

    def test_user_unique_per_workspace(self) -> None:
        ctx = self.create_context()
        self.create_user(ctx.org_id, ctx.workspace_id, user_id="dup-user")
        response = self.client.post(
            "/v1/users",
            json={
                "user_id": "dup-user",
                "display_name": "Dup",
                "org_id": ctx.org_id,
                "workspace_id": ctx.workspace_id,
            },
        )
        self.assertEqual(response.status_code, 409)

    def test_get_user_not_found(self) -> None:
        response = self.client.get("/v1/users/9999")
        self.assertEqual(response.status_code, 404)

    def test_update_user_not_found(self) -> None:
        response = self.client.put("/v1/users/9999", json={"display_name": "Missing"})
        self.assertEqual(response.status_code, 404)

    def test_delete_user_not_found(self) -> None:
        response = self.client.delete("/v1/users/9999")
        self.assertEqual(response.status_code, 404)

    def test_create_user_validation_error(self) -> None:
        response = self.client.post("/v1/users", json={"user_id": "missing"})
        self.assertEqual(response.status_code, 422)


if __name__ == "__main__":
    unittest.main()
