"""User UUID API integration tests."""

from __future__ import annotations

import unittest

from backend.tests._utils import ApiTestBase


class UserUUIDApiTests(ApiTestBase, unittest.TestCase):
    """Validate user UUID endpoints and error scenarios."""

    def test_create_user_uuid_success(self) -> None:
        ctx = self.create_context()
        response = self.client.post(
            "/v1/user-uuids",
            json={"user_id": ctx.user_id, "user_uuid": "user-uuid-100"},
        )
        self.assertEqual(response.status_code, 201)

    def test_user_uuid_unique_globally(self) -> None:
        ctx = self.create_context()
        self.create_user_uuid(ctx.user_id, user_uuid="dup-uuid")
        response = self.client.post(
            "/v1/user-uuids",
            json={"user_id": ctx.user_id, "user_uuid": "dup-uuid"},
        )
        self.assertEqual(response.status_code, 409)

    def test_get_user_uuid_not_found(self) -> None:
        response = self.client.get("/v1/user-uuids/9999")
        self.assertEqual(response.status_code, 404)

    def test_delete_user_uuid_not_found(self) -> None:
        response = self.client.delete("/v1/user-uuids/9999")
        self.assertEqual(response.status_code, 404)

    def test_create_user_uuid_validation_error(self) -> None:
        response = self.client.post("/v1/user-uuids", json={"user_uuid": "missing"})
        self.assertEqual(response.status_code, 422)


if __name__ == "__main__":
    unittest.main()
