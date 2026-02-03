"""Device API integration tests."""

from __future__ import annotations

import unittest

from backend.tests._utils import ApiTestBase


class DeviceApiTests(ApiTestBase, unittest.TestCase):
    """Validate device endpoints and error scenarios."""

    def test_create_device_success(self) -> None:
        ctx = self.create_context()
        response = self.client.post(
            "/v1/devices",
            json={
                "device_client_id": "client-001",
                "device_data": {"os": "ios"},
                "org_id": ctx.org_id,
                "workspace_id": ctx.workspace_id,
            },
        )
        self.assertEqual(response.status_code, 201)

    def test_device_unique_per_workspace(self) -> None:
        ctx = self.create_context()
        self.create_device(ctx.org_id, ctx.workspace_id, device_client_id="dup-device")
        response = self.client.post(
            "/v1/devices",
            json={
                "device_client_id": "dup-device",
                "device_data": {"os": "ios"},
                "org_id": ctx.org_id,
                "workspace_id": ctx.workspace_id,
            },
        )
        self.assertEqual(response.status_code, 409)

    def test_get_device_not_found(self) -> None:
        response = self.client.get("/v1/devices/9999")
        self.assertEqual(response.status_code, 404)

    def test_update_device_not_found(self) -> None:
        response = self.client.put("/v1/devices/9999", json={"device_data": {"os": "android"}})
        self.assertEqual(response.status_code, 404)

    def test_delete_device_not_found(self) -> None:
        response = self.client.delete("/v1/devices/9999")
        self.assertEqual(response.status_code, 404)

    def test_create_device_validation_error(self) -> None:
        response = self.client.post("/v1/devices", json={"device_client_id": "missing"})
        self.assertEqual(response.status_code, 422)


if __name__ == "__main__":
    unittest.main()
