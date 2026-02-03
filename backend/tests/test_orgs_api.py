"""Organization API integration tests."""

from __future__ import annotations

import unittest

from backend.tests._utils import ApiTestBase


class OrgApiTests(ApiTestBase, unittest.TestCase):
    """Validate org CRUD endpoints and error scenarios."""

    def test_create_org_success(self) -> None:
        response = self.client.post(
            "/v1/orgs",
            json={"org_uuid": "org-uuid-10", "org_code": "ORG10", "org_name": "Org 10"},
        )
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.json()["org_code"], "ORG10")

    def test_create_org_duplicate_name_conflict(self) -> None:
        self.create_org(org_uuid="org-uuid-11", org_code="ORG11", org_name="Org 11")
        response = self.client.post(
            "/v1/orgs",
            json={"org_uuid": "org-uuid-12", "org_code": "ORG12", "org_name": "Org 11"},
        )
        self.assertEqual(response.status_code, 409)

    def test_get_org_not_found(self) -> None:
        response = self.client.get("/v1/orgs/9999")
        self.assertEqual(response.status_code, 404)

    def test_update_org_conflict(self) -> None:
        org1 = self.create_org(org_uuid="org-uuid-13", org_code="ORG13", org_name="Org 13")
        self.create_org(org_uuid="org-uuid-14", org_code="ORG14", org_name="Org 14")
        response = self.client.put(
            f"/v1/orgs/{org1['id']}",
            json={"org_code": "ORG14"},
        )
        self.assertEqual(response.status_code, 409)

    def test_update_org_not_found(self) -> None:
        response = self.client.put("/v1/orgs/9999", json={"org_name": "Missing"})
        self.assertEqual(response.status_code, 404)

    def test_delete_org_not_found(self) -> None:
        response = self.client.delete("/v1/orgs/9999")
        self.assertEqual(response.status_code, 404)

    def test_create_org_validation_error(self) -> None:
        response = self.client.post("/v1/orgs", json={"org_code": "ORGX"})
        self.assertEqual(response.status_code, 422)


if __name__ == "__main__":
    unittest.main()
