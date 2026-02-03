"""Shared utilities for API integration tests."""

from __future__ import annotations

import tempfile
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from fastapi.testclient import TestClient

from backend.api.core._00_settings import Settings
from backend.app._00_factory import create_app


@dataclass
class TestContext:
    """Container for common ids used across tests."""

    org_id: str
    workspace_id: str
    user_id: int


class ApiTestBase:
    """Base class providing a real TestClient and helper methods."""

    def setUp(self) -> None:  # type: ignore[override]
        self._temp_dir = tempfile.TemporaryDirectory()
        db_path = Path(self._temp_dir.name) / "test.db"
        self.settings = Settings(database_url=f"sqlite:///{db_path}")
        self.app = create_app(self.settings)
        self.client = TestClient(self.app)
        # Manually enter the TestClient context to trigger lifespan startup.
        self.client.__enter__()

    def tearDown(self) -> None:  # type: ignore[override]
        self.client.__exit__(None, None, None)
        self.client.close()
        self._temp_dir.cleanup()

    def create_org(self, **overrides: Any) -> dict:
        """Create an org and return its payload."""

        payload = {
            "org_uuid": "org-uuid-1",
            "org_code": "ORG1",
            "org_name": "Org One",
        }
        payload.update(overrides)
        response = self.client.post("/v1/orgs", json=payload)
        assert response.status_code == 201, response.text
        return response.json()

    def create_workspace(self, org_id: str, **overrides: Any) -> dict:
        """Create a workspace in the org."""

        payload = {
            "workspace_uuid": "ws-uuid-1",
            "workspace_name": "Main",
            "org_id": org_id,
        }
        payload.update(overrides)
        response = self.client.post("/v1/workspaces", json=payload)
        assert response.status_code == 201, response.text
        return response.json()

    def create_user(self, org_id: str, workspace_id: str, **overrides: Any) -> dict:
        """Create a user in the workspace."""

        payload = {
            "user_id": "user-001",
            "display_name": "User One",
            "org_id": org_id,
            "workspace_id": workspace_id,
        }
        payload.update(overrides)
        response = self.client.post("/v1/users", json=payload)
        assert response.status_code == 201, response.text
        return response.json()

    def create_user_uuid(self, user_id: int, **overrides: Any) -> dict:
        """Create a user UUID mapping."""

        payload = {"user_id": user_id, "user_uuid": "user-uuid-1"}
        payload.update(overrides)
        response = self.client.post("/v1/user-uuids", json=payload)
        assert response.status_code == 201, response.text
        return response.json()

    def create_device(self, org_id: str, workspace_id: str, **overrides: Any) -> dict:
        """Create a device in the workspace."""

        payload = {
            "device_client_id": "client-device-1",
            "device_data": {"os": "ios"},
            "org_id": org_id,
            "workspace_id": workspace_id,
        }
        payload.update(overrides)
        response = self.client.post("/v1/devices", json=payload)
        assert response.status_code == 201, response.text
        return response.json()

    def create_session(
        self, org_id: str, workspace_id: str, user_id: int, **overrides: Any
    ) -> dict:
        """Create a session for a user."""

        payload = {
            "session_id": "sess-1",
            "user_id": user_id,
            "org_id": org_id,
            "workspace_id": workspace_id,
            "session_metadata": {"app_version": "1.0"},
        }
        payload.update(overrides)
        response = self.client.post("/v1/sessions", json=payload)
        assert response.status_code == 201, response.text
        return response.json()

    def create_session_pulse(self, session_id: int, **overrides: Any) -> dict:
        """Create a session pulse."""

        payload = {
            "session_id": session_id,
            "event_type": "heartbeat",
            "pulse_payload": {"latency_ms": 123},
        }
        payload.update(overrides)
        response = self.client.post("/v1/session-pulses", json=payload)
        assert response.status_code == 201, response.text
        return response.json()

    def create_api_key(self, org_id: str, workspace_id: str | None, **overrides: Any) -> dict:
        """Create an API key and return payload (includes plaintext key)."""

        payload = {
            "name": "default",
            "org_id": org_id,
            "workspace_id": workspace_id,
        }
        payload.update(overrides)
        response = self.client.post("/v1/api-keys", json=payload)
        assert response.status_code == 201, response.text
        return response.json()

    def create_audit_log(
        self,
        org_id: str,
        workspace_id: str,
        actor_user_id: int | None,
        **overrides: Any,
    ) -> dict:
        """Create an audit log entry."""

        payload = {
            "action": "create",
            "entity_type": "workspace",
            "entity_id": str(workspace_id),
            "metadata": {"source": "test"},
            "org_id": org_id,
            "workspace_id": workspace_id,
            "actor_user_id": actor_user_id,
        }
        payload.update(overrides)
        response = self.client.post("/v1/audit-logs", json=payload)
        assert response.status_code == 201, response.text
        return response.json()

    def create_metrics_event(self, org_id: str, workspace_id: str, **overrides: Any) -> dict:
        """Create a metrics event."""

        payload = {
            "name": "cpu",
            "value": 0.5,
            "tags": {"host": "local"},
            "org_id": org_id,
            "workspace_id": workspace_id,
        }
        payload.update(overrides)
        response = self.client.post("/v1/metrics-events", json=payload)
        assert response.status_code == 201, response.text
        return response.json()

    def create_log_entry(self, org_id: str, workspace_id: str, **overrides: Any) -> dict:
        """Create a log entry."""

        payload = {
            "level": "INFO",
            "message": "hello",
            "context": {"trace": "abc"},
            "org_id": org_id,
            "workspace_id": workspace_id,
        }
        payload.update(overrides)
        response = self.client.post("/v1/log-entries", json=payload)
        assert response.status_code == 201, response.text
        return response.json()

    def create_context(self) -> TestContext:
        """Create org/workspace/user trio for convenience."""

        org = self.create_org()
        workspace = self.create_workspace(org["id"])
        user = self.create_user(org["id"], workspace["id"])
        return TestContext(org_id=org["id"], workspace_id=workspace["id"], user_id=user["id"])
