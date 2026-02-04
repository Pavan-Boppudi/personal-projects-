from __future__ import annotations

from templates_common import code_explained_md


def render_app_templates(*, feature_dirs: list[str]) -> dict[str, str]:
    metrics_feature = feature_dirs[2] if len(feature_dirs) > 2 else "_03_app_metrics"

    return {
        "backend/app/00_code_explained.md": code_explained_md(
            "backend/app/",
            "Application wiring: app factory, middleware, exception handlers, and top-level router registration.",
        ),
        "backend/app/__init__.py": '"""Application wiring package (factory/middleware/errors)."""\n',
        "backend/app/_00_factory.py": f"""\"\"\"FastAPI app factory.

Best practices included:
- Settings loaded once (env-driven)
- Logging configured centrally
- Consistent JSON error responses
- Request IDs for tracing
- `/metrics` for Prometheus scraping (for dashboards / autoscaling inputs)
\"\"\"

from __future__ import annotations

from fastapi import FastAPI

from backend.api.api._00_v1_router import v1_router
from backend.api.core._00_settings import get_settings
from backend.api.core._05_logging import configure_logging
from backend.api.features.{metrics_feature}._00_router import router as metrics_router
from backend.app._05_middleware import add_middlewares
from backend.app._10_errors import add_exception_handlers


def create_app() -> FastAPI:
    \"\"\"Create and configure the FastAPI application.\"\"\"
    settings = get_settings()
    configure_logging(settings.LOG_LEVEL)

    app = FastAPI(
        title=settings.APP_NAME,
        version=settings.APP_VERSION,
        docs_url=\"/docs\",
        redoc_url=\"/redoc\",
        openapi_url=\"/openapi.json\",
    )

    add_middlewares(app)
    add_exception_handlers(app)

    # Versioned API.
    app.include_router(v1_router)

    # Metrics endpoint (usually not versioned).
    app.include_router(metrics_router)

    return app
""",
        "backend/app/_05_middleware.py": """\"\"\"Application middleware.

Keep middleware here (not scattered across routers/features) so cross-cutting behavior is
obvious and easy to audit.
\"\"\"

from __future__ import annotations

import logging
import time
import uuid

from fastapi import FastAPI, Request

from backend.api.core._15_metrics import observe_http_request


logger = logging.getLogger(__name__)


def add_middlewares(app: FastAPI) -> None:
    \"\"\"Register middlewares on the app.\"\"\"

    @app.middleware(\"http\")
    async def request_id_timing_and_metrics(request: Request, call_next):
        request_id = request.headers.get(\"x-request-id\") or str(uuid.uuid4())
        start = time.perf_counter()

        response = await call_next(request)

        duration_ms = (time.perf_counter() - start) * 1000
        observe_http_request(
            method=request.method,
            path=request.url.path,
            status_code=response.status_code,
            duration_seconds=duration_ms / 1000,
        )
        logger.info(
            \"request_complete\",
            extra={
                \"request_id\": request_id,
                \"method\": request.method,
                \"path\": request.url.path,
                \"duration_ms\": round(duration_ms, 2),
            },
        )

        response.headers[\"x-request-id\"] = request_id
        return response
""",
        "backend/app/_10_errors.py": """\"\"\"Exception handlers.

Best practices:
- Return stable machine-readable `code` values.
- Avoid leaking internals in 500s.
- Keep handler registration centralized.
\"\"\"

from __future__ import annotations

import logging

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse


logger = logging.getLogger(__name__)


def add_exception_handlers(app: FastAPI) -> None:
    \"\"\"Register exception handlers on the app.\"\"\"

    @app.exception_handler(Exception)
    async def unhandled_exception_handler(_: Request, exc: Exception):
        logger.exception(\"unhandled_exception\", exc_info=exc)
        return JSONResponse(
            status_code=500,
            content={
                \"error\": {
                    \"code\": \"internal_error\",
                    \"message\": \"An unexpected error occurred.\",
                }
            },
        )
""",
        "backend/app/tests/00_code_explained.md": code_explained_md(
            "backend/app/tests/",
            "Tests for app wiring (factory/middleware/errors). Keep these lightweight but real.",
        ),
        "backend/app/tests/00_test_create_app.py": """\"\"\"Smoke test: ensure app factory builds a FastAPI app.\"\"\"

from __future__ import annotations

import unittest

from backend.app._00_factory import create_app


class TestCreateApp(unittest.TestCase):
    def test_create_app(self) -> None:
        app = create_app()
        self.assertIsNotNone(app)
""",
    }

