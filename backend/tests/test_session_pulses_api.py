"""Session pulse API integration tests."""

from __future__ import annotations

import unittest

from backend.tests._utils import ApiTestBase


class SessionPulseApiTests(ApiTestBase, unittest.TestCase):
    """Validate session pulse endpoints and error scenarios."""

    def test_create_session_pulse_success(self) -> None:
        ctx = self.create_context()
        session = self.create_session(ctx.org_id, ctx.workspace_id, ctx.user_id)
        response = self.client.post(
            "/v1/session-pulses",
            json={
                "session_id": session["id"],
                "event_type": "heartbeat",
                "pulse_payload": {"latency_ms": 10},
            },
        )
        self.assertEqual(response.status_code, 201)

    def test_create_session_pulse_invalid_session(self) -> None:
        response = self.client.post(
            "/v1/session-pulses",
            json={
                "session_id": 9999,
                "event_type": "heartbeat",
                "pulse_payload": {"latency_ms": 10},
            },
        )
        self.assertEqual(response.status_code, 409)

    def test_get_session_pulse_not_found(self) -> None:
        response = self.client.get("/v1/session-pulses/9999")
        self.assertEqual(response.status_code, 404)

    def test_delete_session_pulse_not_found(self) -> None:
        response = self.client.delete("/v1/session-pulses/9999")
        self.assertEqual(response.status_code, 404)

    def test_create_session_pulse_validation_error(self) -> None:
        response = self.client.post("/v1/session-pulses", json={"event_type": "bad"})
        self.assertEqual(response.status_code, 422)


if __name__ == "__main__":
    unittest.main()
