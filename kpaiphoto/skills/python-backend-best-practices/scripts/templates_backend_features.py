from __future__ import annotations

from templates_common import code_explained_md


def render_feature_templates(*, feature_dirs: list[str]) -> dict[str, str]:
    health_feature = feature_dirs[0] if len(feature_dirs) > 0 else "_01_health_check"
    ready_feature = feature_dirs[1] if len(feature_dirs) > 1 else "_02_readiness_check"
    metrics_feature = feature_dirs[2] if len(feature_dirs) > 2 else "_03_app_metrics"

    return {
        "backend/api/features/00_code_explained.md": code_explained_md(
            "backend/api/features/",
            "Feature modules. Each feature gets its own ordered folder: `_01_two_words/`.",
        ),
        "backend/api/features/__init__.py": '"""Feature modules live here (one folder per feature)."""\n',
        "backend/api/features/tests/00_code_explained.md": code_explained_md(
            "backend/api/features/tests/",
            "Package-level tests for the features namespace (imports, discovery).",
        ),
        "backend/api/features/tests/00_test_features_package_imports.py": """\"\"\"Smoke tests for the features namespace (no mocks, no pytest).\"\"\"

from __future__ import annotations

import unittest


class TestFeaturesPackageImports(unittest.TestCase):
    def test_import_backend_api_features(self) -> None:
        import backend.api.features  # noqa: F401
""",
        # ---- Feature: Health ----
        f"backend/api/features/{health_feature}/00_code_explained.md": code_explained_md(
            f"backend/api/features/{health_feature}/",
            "Health endpoint (liveness). Keep it simple and fast; avoid heavy dependency checks.",
        ),
        f"backend/api/features/{health_feature}/__init__.py": '"""Feature package."""\n',
        f"backend/api/features/{health_feature}/_00_router.py": """\"\"\"Health routes (liveness).\"\"\"

from __future__ import annotations

from fastapi import APIRouter

router = APIRouter(tags=[\"health\"])


@router.get(\"/health\")
def health():
    \"\"\"Liveness endpoint.

For Kubernetes:
- Used by liveness probes.
- Should NOT depend on external systems (DB, downstream APIs).
\"\"\"
    return {\"status\": \"ok\", \"service\": \"ordered-backend\"}
""",
        f"backend/api/features/{health_feature}/tests/00_code_explained.md": code_explained_md(
            f"backend/api/features/{health_feature}/tests/",
            "Feature-level tests (validate real behavior; avoid mocks unless unavoidable).",
        ),
        f"backend/api/features/{health_feature}/tests/00_test_health_handler.py": f"""\"\"\"Feature test: call health() handler directly (no mocks, no pytest).\"\"\"

from __future__ import annotations

import unittest

from backend.api.features.{health_feature}._00_router import health


class TestHealthHandler(unittest.TestCase):
    def test_health_payload(self) -> None:
        payload = health()
        self.assertEqual(payload[\"status\"], \"ok\")
        self.assertIn(\"service\", payload)
""",
        # ---- Feature: Readiness ----
        f"backend/api/features/{ready_feature}/00_code_explained.md": code_explained_md(
            f"backend/api/features/{ready_feature}/",
            "Readiness endpoint. In real systems, check critical dependencies here (DB, queues).",
        ),
        f"backend/api/features/{ready_feature}/__init__.py": '"""Feature package."""\n',
        f"backend/api/features/{ready_feature}/_00_router.py": """\"\"\"Readiness routes.\"\"\"

from __future__ import annotations

from fastapi import APIRouter

router = APIRouter(tags=[\"readiness\"])


@router.get(\"/ready\")
def ready():
    \"\"\"Readiness endpoint.

For Kubernetes:
- Used by readiness probes.
- Should check dependencies required to serve real traffic (DB connectivity, etc.).
\"\"\"
    return {\"status\": \"ok\", \"ready\": True}
""",
        f"backend/api/features/{ready_feature}/tests/00_code_explained.md": code_explained_md(
            f"backend/api/features/{ready_feature}/tests/",
            "Readiness tests. Add real dependency checks when you add real dependencies.",
        ),
        f"backend/api/features/{ready_feature}/tests/00_test_ready_handler.py": f"""\"\"\"Feature test: call ready() handler directly (no mocks, no pytest).\"\"\"

from __future__ import annotations

import unittest

from backend.api.features.{ready_feature}._00_router import ready


class TestReadyHandler(unittest.TestCase):
    def test_ready_payload(self) -> None:
        payload = ready()
        self.assertTrue(payload[\"ready\"])
""",
        # ---- Feature: Metrics ----
        f"backend/api/features/{metrics_feature}/00_code_explained.md": code_explained_md(
            f"backend/api/features/{metrics_feature}/",
            "Prometheus `/metrics` endpoint. Supports dashboards and autoscaling inputs.",
        ),
        f"backend/api/features/{metrics_feature}/__init__.py": '"""Feature package."""\n',
        f"backend/api/features/{metrics_feature}/_00_router.py": """\"\"\"Metrics endpoint for Prometheus.\"\"\"

from __future__ import annotations

from fastapi import APIRouter, Response
from prometheus_client import CONTENT_TYPE_LATEST, generate_latest

router = APIRouter(tags=[\"metrics\"])


@router.get(\"/metrics\")
def metrics() -> Response:
    \"\"\"Expose Prometheus metrics.

Notes:
- Keep this endpoint lightweight.
- Consider protecting it (network policy / auth) depending on your environment.
\"\"\"
    return Response(content=generate_latest(), media_type=CONTENT_TYPE_LATEST)
""",
        f"backend/api/features/{metrics_feature}/tests/00_code_explained.md": code_explained_md(
            f"backend/api/features/{metrics_feature}/tests/",
            "Metrics tests. Validate that the endpoint emits Prometheus formatted output.",
        ),
        f"backend/api/features/{metrics_feature}/tests/00_test_metrics_handler.py": f"""\"\"\"Feature test: call metrics() handler directly (no mocks, no pytest).\"\"\"

from __future__ import annotations

import unittest

from backend.api.features.{metrics_feature}._00_router import metrics


class TestMetricsHandler(unittest.TestCase):
    def test_metrics_content_type(self) -> None:
        resp = metrics()
        self.assertIn(\"text/plain\", resp.media_type)
""",
    }

