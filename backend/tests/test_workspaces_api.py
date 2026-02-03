"""Workspace API integration tests."""

from __future__ import annotations

import unittest

from backend.tests._utils import ApiTestBase


class WorkspaceApiTests(ApiTestBase, unittest.TestCase):
    """Validate workspace CRUD endpoints and error scenarios."""

    def test_create_workspace_success(self) -> None:
        org = self.create_org(org_uuid="org-uuid-20", org_code="ORG20", org_name="Org 20")
        response = self.client.post(
            "/v1/workspaces",
            json={
                "workspace_uuid": "ws-uuid-20",
                "workspace_name": "Core",
                "org_id": org["id"],
            },
        )
        self.assertEqual(response.status_code, 201)

    def test_workspace_unique_within_org(self) -> None:
        org = self.create_org(org_uuid="org-uuid-21", org_code="ORG21", org_name="Org 21")
        self.create_workspace(org["id"], workspace_uuid="ws-uuid-21", workspace_name="Ops")
        response = self.client.post(
            "/v1/workspaces",
            json={
                "workspace_uuid": "ws-uuid-22",
                "workspace_name": "Ops",
                "org_id": org["id"],
            },
        )
        self.assertEqual(response.status_code, 409)

    def test_workspace_same_name_different_orgs(self) -> None:
        org1 = self.create_org(org_uuid="org-uuid-22", org_code="ORG22", org_name="Org 22")
        org2 = self.create_org(org_uuid="org-uuid-23", org_code="ORG23", org_name="Org 23")
        response1 = self.client.post(
            "/v1/workspaces",
            json={
                "workspace_uuid": "ws-uuid-23",
                "workspace_name": "Shared",
                "org_id": org1["id"],
            },
        )
        response2 = self.client.post(
            "/v1/workspaces",
            json={
                "workspace_uuid": "ws-uuid-24",
                "workspace_name": "Shared",
                "org_id": org2["id"],
            },
        )
        self.assertEqual(response1.status_code, 201)
        self.assertEqual(response2.status_code, 201)

    def test_update_workspace_conflict(self) -> None:
        org = self.create_org(org_uuid="org-uuid-24", org_code="ORG24", org_name="Org 24")
        ws1 = self.create_workspace(org["id"], workspace_uuid="ws-uuid-25", workspace_name="A")
        self.create_workspace(org["id"], workspace_uuid="ws-uuid-26", workspace_name="B")
        response = self.client.put(
            f"/v1/workspaces/{ws1['id']}",
            json={"workspace_name": "B"},
        )
        self.assertEqual(response.status_code, 409)

    def test_get_workspace_not_found(self) -> None:
        response = self.client.get("/v1/workspaces/9999")
        self.assertEqual(response.status_code, 404)

    def test_update_workspace_not_found(self) -> None:
        response = self.client.put("/v1/workspaces/9999", json={"workspace_name": "Missing"})
        self.assertEqual(response.status_code, 404)

    def test_delete_workspace_not_found(self) -> None:
        response = self.client.delete("/v1/workspaces/9999")
        self.assertEqual(response.status_code, 404)

    def test_create_workspace_validation_error(self) -> None:
        response = self.client.post("/v1/workspaces", json={"workspace_name": "Missing"})
        self.assertEqual(response.status_code, 422)


if __name__ == "__main__":
    unittest.main()
