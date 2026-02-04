from __future__ import annotations

from templates_common import code_explained_md


def render_api_templates(*, feature_dirs: list[str]) -> dict[str, str]:
    health_feature = feature_dirs[0] if len(feature_dirs) > 0 else "_01_health_check"
    ready_feature = feature_dirs[1] if len(feature_dirs) > 1 else "_02_readiness_check"

    return {
        "backend/api/00_code_explained.md": code_explained_md(
            "backend/api/",
            "Application code (routers, core settings/logging, feature modules).",
        ),
        "backend/api/__init__.py": '"""Top-level API package (routers + core helpers)."""\n',
        "backend/api/tests/00_code_explained.md": code_explained_md(
            "backend/api/tests/",
            "Basic package-level tests for `backend.api` (imports and minimal smoke checks).",
        ),
        "backend/api/tests/00_test_api_package_imports.py": """\"\"\"Smoke tests for the `backend.api` package (no mocks, no pytest).\"\"\"

from __future__ import annotations

import unittest


class TestApiPackageImports(unittest.TestCase):
    def test_import_backend_api(self) -> None:
        import backend.api  # noqa: F401
""",
        "backend/api/api/00_code_explained.md": code_explained_md(
            "backend/api/api/",
            "Router composition layer. Aggregates feature routers into versioned API routers.",
        ),
        "backend/api/api/__init__.py": '"""Router composition package (keep routing decisions here)."""\n',
        "backend/api/api/_00_v1_router.py": f"""\"\"\"API v1 router composition.

Best practices baked in:
- Versioned prefix (`/v1`) so you can evolve your API without breaking clients.
- Keep health/readiness endpoints *not* rate limited (k8s probes should always succeed).
- Apply cross-cutting dependencies (rate limiting, auth, etc.) to application endpoints.
\"\"\"

from __future__ import annotations

from fastapi import APIRouter, Depends

from backend.api.core._10_rate_limit import rate_limit_dependency
from backend.api.features.{health_feature}._00_router import router as health_router
from backend.api.features.{ready_feature}._00_router import router as ready_router


v1_router = APIRouter(prefix=\"/v1\")

# Probes / status endpoints: keep unthrottled.
v1_router.include_router(health_router)
v1_router.include_router(ready_router)

# Application endpoints: apply rate limiting by default.
_app = APIRouter(dependencies=[Depends(rate_limit_dependency)])

# Add feature routers that represent real business operations here:
# _app.include_router(user_router)

v1_router.include_router(_app)
""",
        "backend/api/api/tests/00_code_explained.md": code_explained_md(
            "backend/api/api/tests/",
            "Tests for router wiring (imports, prefixes, and basic smoke checks).",
        ),
        "backend/api/api/tests/00_test_v1_router_imports.py": """\"\"\"Smoke tests for router composition (no mocks, no pytest).\"\"\"

from __future__ import annotations

import unittest

from backend.api.api._00_v1_router import v1_router


class TestV1RouterImports(unittest.TestCase):
    def test_router_has_prefix(self) -> None:
        self.assertEqual(v1_router.prefix, \"/v1\")
""",
        "backend/api/core/00_code_explained.md": code_explained_md(
            "backend/api/core/",
            "Core cross-cutting infrastructure: settings, logging, rate limiting, metrics.",
        ),
        "backend/api/core/__init__.py": '"""Core utilities (settings/logging/rate-limiting/metrics)."""\n',
        "backend/api/core/_00_settings.py": """\"\"\"Application settings.

Best practices:
- Centralize configuration in one place.
- Read from environment variables (12-factor).
- Keep defaults safe and development-friendly.
\"\"\"

from __future__ import annotations

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    \"\"\"Environment-driven configuration for the service.\"\"\"

    model_config = SettingsConfigDict(
        env_file=\".env\",
        env_file_encoding=\"utf-8\",
        case_sensitive=False,
    )

    # Service identity
    APP_NAME: str = \"ordered-backend\"
    APP_VERSION: str = \"0.1.0\"

    # Observability
    LOG_LEVEL: str = \"INFO\"

    # Rate limiting
    RATE_LIMIT_MODE: str = \"in_memory\"  # in_memory | disabled | redis (placeholder)
    RATE_LIMIT_REQUESTS: int = 60
    RATE_LIMIT_WINDOW_SECONDS: int = 60


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    \"\"\"Return cached settings (avoid re-parsing env on every import).\"\"\"
    return Settings()
""",
        "backend/api/core/_05_logging.py": """\"\"\"Logging configuration.

Keep logging setup out of business logic modules. Prefer structured key/value logs so
production log systems can index and search fields.
\"\"\"

from __future__ import annotations

import logging
import sys


def configure_logging(level: str) -> None:
    \"\"\"Configure root logging once.\"\"\"
    logging.basicConfig(
        level=getattr(logging, level.upper(), logging.INFO),
        stream=sys.stdout,
        format=\"%(asctime)s %(levelname)s %(name)s %(message)s\",
    )
""",
        "backend/api/core/_10_rate_limit.py": """\"\"\"Rate limiting dependency.

Important production notes:
- An in-memory limiter is *per pod*. With Horizontal Pod Autoscaling (HPA), each pod
  will enforce limits independently. This may be acceptable for prototypes but not
  for strict global limits.
- For production, use a shared store (commonly Redis) and key by API key/user id.

This template keeps the interface clean so you can swap implementations later.
\"\"\"

from __future__ import annotations

import threading
import time
from dataclasses import dataclass

from fastapi import HTTPException, Request

from backend.api.core._00_settings import get_settings


@dataclass(frozen=True)
class RateLimitDecision:
    allowed: bool
    remaining: int
    reset_epoch_seconds: int


class InMemoryFixedWindowRateLimiter:
    \"\"\"Fixed-window rate limiter (process-local).\"\"\"

    def __init__(self, *, capacity: int, window_seconds: int) -> None:
        self._capacity = int(capacity)
        self._window_seconds = int(window_seconds)
        self._lock = threading.Lock()
        self._buckets: dict[tuple[str, int], int] = {}

    def _window_start(self, now: float) -> int:
        return int(now // self._window_seconds) * self._window_seconds

    def allow(self, key: str, now: float | None = None) -> RateLimitDecision:
        now = time.time() if now is None else float(now)
        window_start = self._window_start(now)
        bucket_key = (key, window_start)
        reset_at = window_start + self._window_seconds

        with self._lock:
            used = self._buckets.get(bucket_key, 0)
            if used >= self._capacity:
                return RateLimitDecision(False, 0, reset_at)
            used += 1
            self._buckets[bucket_key] = used
            remaining = max(0, self._capacity - used)
            return RateLimitDecision(True, remaining, reset_at)


def _rate_limit_key(request: Request) -> str:
    # Best-effort client key. For production, prefer API keys / user IDs.
    host = getattr(request.client, \"host\", None) or \"unknown\"
    return f\"ip:{host}\"


_settings = get_settings()
_limiter = InMemoryFixedWindowRateLimiter(
    capacity=_settings.RATE_LIMIT_REQUESTS,
    window_seconds=_settings.RATE_LIMIT_WINDOW_SECONDS,
)


def rate_limit_dependency(request: Request) -> None:
    \"\"\"FastAPI dependency that enforces a basic rate limit.\"\"\"
    settings = get_settings()
    if settings.RATE_LIMIT_MODE == \"disabled\":
        return

    if settings.RATE_LIMIT_MODE != \"in_memory\":
        # Placeholder for a future Redis/shared-store implementation.
        return

    key = _rate_limit_key(request)
    decision = _limiter.allow(key)
    if not decision.allowed:
        raise HTTPException(
            status_code=429,
            detail={
                \"error\": {
                    \"code\": \"rate_limited\",
                    \"message\": \"Too many requests.\",
                    \"reset_epoch_seconds\": decision.reset_epoch_seconds,
                }
            },
        )
""",
        "backend/api/core/_15_metrics.py": """\"\"\"Prometheus metrics helpers.

This module provides minimal, production-friendly primitives:
- A histogram for HTTP request latency
- A counter for HTTP requests by method/path/status

Expose these via `/metrics` (see the metrics feature router).
\"\"\"

from __future__ import annotations

from prometheus_client import Counter, Histogram


HTTP_REQUESTS_TOTAL = Counter(
    \"http_requests_total\",
    \"Total HTTP requests\",
    labelnames=(\"method\", \"path\", \"status_code\"),
)

HTTP_REQUEST_DURATION_SECONDS = Histogram(
    \"http_request_duration_seconds\",
    \"HTTP request duration in seconds\",
    labelnames=(\"method\", \"path\", \"status_code\"),
    buckets=(0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10),
)


def observe_http_request(*, method: str, path: str, status_code: int, duration_seconds: float) -> None:
    \"\"\"Record request count and latency.\"\"\"
    sc = str(int(status_code))
    HTTP_REQUESTS_TOTAL.labels(method=method, path=path, status_code=sc).inc()
    HTTP_REQUEST_DURATION_SECONDS.labels(method=method, path=path, status_code=sc).observe(duration_seconds)
""",
        "backend/api/core/tests/00_code_explained.md": code_explained_md(
            "backend/api/core/tests/",
            "Tests for core utilities (settings/logging/rate limiting/metrics) using `unittest`.",
        ),
        "backend/api/core/tests/00_test_rate_limiter.py": """\"\"\"Rate limiter behavior tests (no mocks, no pytest).\"\"\"

from __future__ import annotations

import unittest

from backend.api.core._10_rate_limit import InMemoryFixedWindowRateLimiter


class TestRateLimiter(unittest.TestCase):
    def test_blocks_after_capacity_within_window(self) -> None:
        limiter = InMemoryFixedWindowRateLimiter(capacity=2, window_seconds=60)

        d1 = limiter.allow(\"k\", now=0.0)
        d2 = limiter.allow(\"k\", now=1.0)
        d3 = limiter.allow(\"k\", now=2.0)

        self.assertTrue(d1.allowed)
        self.assertTrue(d2.allowed)
        self.assertFalse(d3.allowed)
        self.assertEqual(d3.remaining, 0)

    def test_resets_in_new_window(self) -> None:
        limiter = InMemoryFixedWindowRateLimiter(capacity=1, window_seconds=10)

        self.assertTrue(limiter.allow(\"k\", now=0.0).allowed)
        self.assertFalse(limiter.allow(\"k\", now=1.0).allowed)

        # New window starts at t=10
        self.assertTrue(limiter.allow(\"k\", now=10.0).allowed)
""",
    }

