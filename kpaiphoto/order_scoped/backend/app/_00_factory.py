"""FastAPI app factory.

Best practices included:
- Settings loaded once (env-driven)
- Logging configured centrally
- Consistent JSON error responses
- Request IDs for tracing
- `/metrics` for Prometheus scraping (for dashboards / autoscaling inputs)
"""

from __future__ import annotations

from fastapi import FastAPI

from backend.api.api._00_v1_router import v1_router
from backend.api.core._00_settings import get_settings
from backend.api.core._05_logging import configure_logging
from backend.api.features._03_app_metrics._00_router import router as metrics_router
from backend.app._03_cors import add_cors_middleware
from backend.app._05_middleware import add_middlewares
from backend.app._10_errors import add_exception_handlers
from backend.domain.analysis._10_store import InMemoryAnalysisStore
from backend.domain.config._10_store import InMemoryConfigStore
from backend.domain.jobs._00_worker import start_inprocess_worker


def create_app() -> FastAPI:
    """Create and configure the FastAPI application."""
    settings = get_settings()
    configure_logging(settings.LOG_LEVEL)

    app = FastAPI(
        title=settings.APP_NAME,
        version=settings.APP_VERSION,
        docs_url="/docs",
        redoc_url="/redoc",
        openapi_url="/openapi.json",
    )

    add_cors_middleware(app, settings)
    add_middlewares(app)
    add_exception_handlers(app)

    # In-process dev stores/workers (replace with DB/queue later).
    app.state.analysis_store = InMemoryAnalysisStore()
    app.state.config_store = InMemoryConfigStore()
    app.state.analysis_worker = start_inprocess_worker(store=app.state.analysis_store, config_store=app.state.config_store)

    @app.on_event("shutdown")
    def _shutdown() -> None:
        worker = getattr(app.state, "analysis_worker", None)
        if worker is not None:
            worker.stop()

    # Versioned API.
    app.include_router(v1_router)

    # Metrics endpoint (usually not versioned).
    app.include_router(metrics_router)

    return app
