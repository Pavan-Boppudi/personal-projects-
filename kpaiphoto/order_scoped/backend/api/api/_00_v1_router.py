"""API v1 router composition.

Best practices baked in:
- Versioned prefix (`/v1`) so you can evolve your API without breaking clients.
- Keep health/readiness endpoints *not* rate limited (k8s probes should always succeed).
- Apply cross-cutting dependencies (rate limiting, auth, etc.) to application endpoints.
"""

from __future__ import annotations

from fastapi import APIRouter, Depends

from backend.api.core._10_rate_limit import rate_limit_dependency
from backend.api.features._01_health_check._00_router import router as health_router
from backend.api.features._02_readiness_check._00_router import router as ready_router
from backend.api.features._04_image_pipeline._00_router import router as image_pipeline_router
from backend.api.features._05_analysis_api._00_router import router as analysis_router
from backend.api.features._06_dataset_browser._00_router import router as dataset_router


v1_router = APIRouter(prefix="/v1")

# Probes / status endpoints: keep unthrottled.
v1_router.include_router(health_router)
v1_router.include_router(ready_router)

# Application endpoints: apply rate limiting by default.
_app = APIRouter(dependencies=[Depends(rate_limit_dependency)])

# Add feature routers that represent real business operations here:
_app.include_router(image_pipeline_router)
_app.include_router(analysis_router)
_app.include_router(dataset_router)

v1_router.include_router(_app)
