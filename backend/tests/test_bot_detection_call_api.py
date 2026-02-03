"""Integration tests for unified bot detection call endpoint."""

from __future__ import annotations

import unittest

from backend.tests._utils import ApiTestBase


class BotDetectionCallApiTests(ApiTestBase):
    """Verify unified bot detection response shape."""

    def test_bot_detection_call_returns_checks(self) -> None:
        context = self.create_context()
        session_id = "sess-bot-1"
        session_pulse = 1

        keyboard_events = []
        for i in range(30):
            ts = i * 120.0
            keyboard_events.append([1, "ALPHA", "ALPHA", 0.0, ts, ts + 80.0, 0.5, "STD", 0])

        mouse_gestures = []
        for i in range(12):
            origin = 1000.0 + i * 200.0
            mouse_gestures.append(
                [origin, 120.0, 100.0, 98.0, 0.8, 1.2, 0.2, 0.2, 1.02, 0.1, 0.0, 1]
            )

        telemetry_payload = {
            "telemetry": {
                "keyboard": {"events": keyboard_events},
                "mouse": {"gestures": mouse_gestures},
            }
        }

        batch_payload = {
            "device_client_id": "device-1",
            "session_id": session_id,
            "session_pulse": session_pulse,
            "mode": "continuous",
            "payload": telemetry_payload,
            "org_id": context.org_id,
            "workspace_id": context.workspace_id,
        }

        response = self.client.post("/v1/telemetry-batches", json=batch_payload)
        self.assertEqual(response.status_code, 201, response.text)

        call_payload = {
            "session_id": session_id,
            "session_pulse": session_pulse,
            "org_id": context.org_id,
            "workspace_id": context.workspace_id,
        }

        call_response = self.client.post("/v1/bot-detection/call", json=call_payload)
        self.assertEqual(call_response.status_code, 200, call_response.text)
        data = call_response.json()
        self.assertIn("bot_checks", data)
        self.assertIn("keyboard", data["bot_checks"])
        self.assertIn("mouse", data["bot_checks"])
        self.assertIn("summary", data)


if __name__ == "__main__":
    unittest.main()
