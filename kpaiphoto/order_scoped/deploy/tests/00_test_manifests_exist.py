"""Sanity checks for k8s manifests.

These tests intentionally avoid:
- pytest
- mocking
- calling out to kubectl (so they can run anywhere)

They validate:
- key files exist
- key strings exist (Deployment, Service, HPA, probes)
"""

from __future__ import annotations

import pathlib
import unittest


ROOT = pathlib.Path(__file__).resolve().parents[2]
DEPLOY = ROOT / "deploy"


class TestManifestsExist(unittest.TestCase):
    def test_required_files_exist(self) -> None:
        required = [
            DEPLOY / "00_namespace.yaml",
            DEPLOY / "05_configmap.yaml",
            DEPLOY / "10_deployment.yaml",
            DEPLOY / "15_service.yaml",
            DEPLOY / "20_hpa.yaml",
            DEPLOY / "25_pdb.yaml",
        ]
        for p in required:
            self.assertTrue(p.exists(), f"Missing manifest: {p}")

    def test_deployment_has_probes(self) -> None:
        text = (DEPLOY / "10_deployment.yaml").read_text(encoding="utf-8")
        self.assertIn("kind: Deployment", text)
        self.assertIn("readinessProbe:", text)
        self.assertIn("livenessProbe:", text)
        self.assertIn("/v1/ready", text)
        self.assertIn("/v1/health", text)

    def test_hpa_targets_deployment(self) -> None:
        text = (DEPLOY / "20_hpa.yaml").read_text(encoding="utf-8")
        self.assertIn("kind: HorizontalPodAutoscaler", text)
        self.assertIn("apiVersion: autoscaling/v2", text)
        self.assertIn("scaleTargetRef:", text)
        self.assertIn("kind: Deployment", text)
        self.assertIn("name: ordered-backend", text)
