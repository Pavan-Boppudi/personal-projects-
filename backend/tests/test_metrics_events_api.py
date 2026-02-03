"""Metrics event API integration tests."""

from __future__ import annotations

import unittest

from backend.tests._utils import ApiTestBase


class MetricsEventApiTests(ApiTestBase, unittest.TestCase):
    """Validate metrics event endpoints and error scenarios."""

    def test_create_metrics_event_success(self) -> None:
        ctx = self.create_context()
        response = self.client.post(
            "/v1/metrics-events",
            json={
                "name": "cpu",
                "value": 0.7,
                "tags": {"host": "local"},
                "org_id": ctx.org_id,
                "workspace_id": ctx.workspace_id,
            },
        )
        self.assertEqual(response.status_code, 201)

    def test_create_metrics_event_invalid_fk(self) -> None:
        response = self.client.post(
            "/v1/metrics-events",
            json={
                "name": "cpu",
                "value": 0.7,
                "tags": {},
                "org_id": 9999,
                "workspace_id": 9999,
            },
        )
        self.assertEqual(response.status_code, 409)

    def test_get_metrics_event_not_found(self) -> None:
        response = self.client.get("/v1/metrics-events/9999")
        self.assertEqual(response.status_code, 404)

    def test_delete_metrics_event_not_found(self) -> None:
        response = self.client.delete("/v1/metrics-events/9999")
        self.assertEqual(response.status_code, 404)

    def test_create_metrics_event_validation_error(self) -> None:
        response = self.client.post("/v1/metrics-events", json={"name": "cpu"})
        self.assertEqual(response.status_code, 422)


if __name__ == "__main__":
    unittest.main()
