"""API key API integration tests."""

from __future__ import annotations

import unittest

from backend.tests._utils import ApiTestBase


class ApiKeyApiTests(ApiTestBase, unittest.TestCase):
    """Validate API key endpoints and error scenarios."""

    def test_create_api_key_success(self) -> None:
        ctx = self.create_context()
        response = self.client.post(
            "/v1/api-keys",
            json={"name": "default", "org_id": ctx.org_id, "workspace_id": ctx.workspace_id},
        )
        self.assertEqual(response.status_code, 201)
        payload = response.json()
        self.assertIn("api_key_plaintext", payload)

    def test_list_api_keys(self) -> None:
        ctx = self.create_context()
        self.create_api_key(ctx.org_id, ctx.workspace_id)
        response = self.client.get("/v1/api-keys")
        self.assertEqual(response.status_code, 200)
        self.assertGreaterEqual(len(response.json()), 1)

    def test_get_api_key_not_found(self) -> None:
        response = self.client.get("/v1/api-keys/9999")
        self.assertEqual(response.status_code, 404)

    def test_revoke_api_key(self) -> None:
        ctx = self.create_context()
        api_key = self.create_api_key(ctx.org_id, ctx.workspace_id)
        response = self.client.post(f"/v1/api-keys/{api_key['id']}/revoke")
        self.assertEqual(response.status_code, 200)
        self.assertIsNotNone(response.json()["revoked_at"])

    def test_revoke_api_key_not_found(self) -> None:
        response = self.client.post("/v1/api-keys/9999/revoke")
        self.assertEqual(response.status_code, 404)

    def test_delete_api_key_not_found(self) -> None:
        response = self.client.delete("/v1/api-keys/9999")
        self.assertEqual(response.status_code, 404)

    def test_create_api_key_validation_error(self) -> None:
        response = self.client.post("/v1/api-keys", json={"name": "missing"})
        self.assertEqual(response.status_code, 422)


if __name__ == "__main__":
    unittest.main()
