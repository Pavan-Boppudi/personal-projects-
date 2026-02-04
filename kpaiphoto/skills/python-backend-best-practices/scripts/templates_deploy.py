from __future__ import annotations

from templates_common import code_explained_md


def render_deploy_templates() -> dict[str, str]:
    """
    Kubernetes-ready deployment scaffolding (incl. HPA).

    These manifests are intentionally generic:
    - Replace image names and namespaces for your environment.
    - Consider using Kustomize or Helm for real deployments.
    """
    return {
        "deploy/00_code_explained.md": code_explained_md(
            "deploy/",
            "Kubernetes manifests for running the service with horizontal pod autoscaling (HPA).",
        ),
        "deploy/00_namespace.yaml": """apiVersion: v1
kind: Namespace
metadata:
  name: ordered-backend
""",
        "deploy/05_configmap.yaml": """apiVersion: v1
kind: ConfigMap
metadata:
  name: ordered-backend-config
  namespace: ordered-backend
data:
  APP_NAME: ordered-backend
  APP_VERSION: "0.1.0"
  LOG_LEVEL: INFO
  RATE_LIMIT_MODE: in_memory
  RATE_LIMIT_REQUESTS: "60"
  RATE_LIMIT_WINDOW_SECONDS: "60"
""",
        "deploy/10_deployment.yaml": """apiVersion: apps/v1
kind: Deployment
metadata:
  name: ordered-backend
  namespace: ordered-backend
  labels:
    app: ordered-backend
spec:
  replicas: 2
  selector:
    matchLabels:
      app: ordered-backend
  template:
    metadata:
      labels:
        app: ordered-backend
    spec:
      containers:
        - name: api
          image: ordered-backend:latest
          imagePullPolicy: IfNotPresent
          ports:
            - name: http
              containerPort: 8000
          envFrom:
            - configMapRef:
                name: ordered-backend-config
          resources:
            # HPA works best when requests/limits are set.
            requests:
              cpu: 100m
              memory: 128Mi
            limits:
              cpu: 500m
              memory: 512Mi
          readinessProbe:
            httpGet:
              path: /v1/ready
              port: http
            initialDelaySeconds: 2
            periodSeconds: 5
            timeoutSeconds: 2
            failureThreshold: 3
          livenessProbe:
            httpGet:
              path: /v1/health
              port: http
            initialDelaySeconds: 5
            periodSeconds: 10
            timeoutSeconds: 2
            failureThreshold: 3
""",
        "deploy/15_service.yaml": """apiVersion: v1
kind: Service
metadata:
  name: ordered-backend
  namespace: ordered-backend
  labels:
    app: ordered-backend
spec:
  selector:
    app: ordered-backend
  ports:
    - name: http
      port: 80
      targetPort: http
  type: ClusterIP
""",
        "deploy/20_hpa.yaml": """apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: ordered-backend
  namespace: ordered-backend
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: ordered-backend
  minReplicas: 2
  maxReplicas: 10
  metrics:
    - type: Resource
      resource:
        name: cpu
        target:
          type: Utilization
          averageUtilization: 70
""",
        "deploy/25_pdb.yaml": """apiVersion: policy/v1
kind: PodDisruptionBudget
metadata:
  name: ordered-backend
  namespace: ordered-backend
spec:
  minAvailable: 1
  selector:
    matchLabels:
      app: ordered-backend
""",
        "deploy/tests/00_code_explained.md": code_explained_md(
            "deploy/tests/",
            "Sanity checks for deployment manifests (text-level checks, no kubectl required).",
        ),
        "deploy/tests/00_test_manifests_exist.py": """\"\"\"Sanity checks for k8s manifests.

These tests intentionally avoid:
- pytest
- mocking
- calling out to kubectl (so they can run anywhere)

They validate:
- key files exist
- key strings exist (Deployment, Service, HPA, probes)
\"\"\"

from __future__ import annotations

import pathlib
import unittest


ROOT = pathlib.Path(__file__).resolve().parents[2]
DEPLOY = ROOT / \"deploy\"


class TestManifestsExist(unittest.TestCase):
    def test_required_files_exist(self) -> None:
        required = [
            DEPLOY / \"00_namespace.yaml\",
            DEPLOY / \"05_configmap.yaml\",
            DEPLOY / \"10_deployment.yaml\",
            DEPLOY / \"15_service.yaml\",
            DEPLOY / \"20_hpa.yaml\",
            DEPLOY / \"25_pdb.yaml\",
        ]
        for p in required:
            self.assertTrue(p.exists(), f\"Missing manifest: {p}\")

    def test_deployment_has_probes(self) -> None:
        text = (DEPLOY / \"10_deployment.yaml\").read_text(encoding=\"utf-8\")
        self.assertIn(\"kind: Deployment\", text)
        self.assertIn(\"readinessProbe:\", text)
        self.assertIn(\"livenessProbe:\", text)
        self.assertIn(\"/v1/ready\", text)
        self.assertIn(\"/v1/health\", text)

    def test_hpa_targets_deployment(self) -> None:
        text = (DEPLOY / \"20_hpa.yaml\").read_text(encoding=\"utf-8\")
        self.assertIn(\"kind: HorizontalPodAutoscaler\", text)
        self.assertIn(\"apiVersion: autoscaling/v2\", text)
        self.assertIn(\"scaleTargetRef:\", text)
        self.assertIn(\"kind: Deployment\", text)
        self.assertIn(\"name: ordered-backend\", text)
""",
    }

