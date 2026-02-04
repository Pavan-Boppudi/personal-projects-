"""Application factory for FastAPI."""

from __future__ import annotations

from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI

from ..api.api._00_v1_router import v1_router
from ..api.features._03_app_metrics._00_router import router as metrics_router
from ..api.core._00_settings import Settings
from ..api.core._05_logging import setup_logging
from ..api.core._06_observability import configure_otel
from ..api.core._07_error_reporting import init_error_reporting
from ..api.core._40_qdrant import warm_qdrant
from ..api.core.utils import close_db_pool
from ..api.db._00_engine import build_engine
from ..api.db._05_session import build_sessionmaker
from ..api.db._20_init_db import init_db
from ..domain.analysis._10_store import InMemoryAnalysisStore
from ..domain.config._10_store import InMemoryConfigStore
from ..domain.jobs._00_worker import start_inprocess_worker
from ._05_middleware import register_middlewares
from ._10_errors import register_error_handlers


def create_app(settings: Settings | None = None) -> FastAPI:
    """Create the FastAPI application with all dependencies wired."""

    settings = settings or Settings()
    setup_logging()
    init_error_reporting(settings)

    engine = build_engine(settings)
    sql_path = Path(__file__).resolve().parents[1] / "sql" / "00_init.sql"

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        init_db(
            engine,
            sql_path=sql_path,
            schema=settings.database_schema
            if engine.dialect.name == "postgresql"
            else None,
        )
        warm_qdrant(vector_dim=256, settings_obj=settings)
        yield
        await close_db_pool()
        engine.dispose()

    app = FastAPI(title="KBio Backend", version="0.1.0", lifespan=lifespan)
    app.state.engine = engine
    app.state.sessionmaker = build_sessionmaker(engine)
    app.state.analysis_store = InMemoryAnalysisStore()
    app.state.config_store = InMemoryConfigStore()
    app.state.analysis_worker = start_inprocess_worker(
        store=app.state.analysis_store, config_store=app.state.config_store
    )

    register_middlewares(app, settings)
    register_error_handlers(app)
    configure_otel(app, settings)
    app.include_router(v1_router, prefix=settings.api_v1_prefix)
    app.include_router(metrics_router)

    @app.on_event("shutdown")
    def _shutdown() -> None:
        worker = getattr(app.state, "analysis_worker", None)
        if worker is not None:
            worker.stop()
    return app
