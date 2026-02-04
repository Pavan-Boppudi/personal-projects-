"""Versioned API router."""

from __future__ import annotations

from fastapi import APIRouter

from ..features._01_health_check._00_router import router as health_router
from ..features._02_readiness_check._00_router import router as ready_router
from ..features._04_image_pipeline._00_router import router as image_pipeline_router
from ..features._05_analysis_api._00_router import router as analysis_router
from ..features._06_dataset_browser._00_router import router as dataset_router
from ..features._10_orgs._00_router import router as orgs_router
from ..features._11_workspaces._00_router import router as workspaces_router
from ..features._12_api_keys._00_router import router as api_keys_router
from ..features._13_devices._00_router import router as devices_router
from ..features._14_users._00_router import router as users_router
from ..features._15_user_uuids._00_router import router as user_uuids_router
from ..features._16_sessions._00_router import router as sessions_router
from ..features._17_session_pulses._00_router import router as session_pulses_router
from ..features._18_audit_logs._00_router import router as audit_logs_router
from ..features._19_metrics_events._00_router import router as metrics_events_router
from ..features._20_log_entries._00_router import router as log_entries_router
from ..features._21_device_alpha._00_router import router as device_alpha_router
from ..features._22_location_alpha._00_router import router as location_alpha_router
from ..features._23_network_alpha._00_router import router as network_alpha_router
from ..features._24_keyboard_alpha._00_router import router as keyboard_alpha_router
from ..features._25_mouse_alpha._00_router import router as mouse_alpha_router
from ..features._26_telemetry_batches._00_router import router as telemetry_batches_router
from ..features._27_auth._00_router import router as auth_router
from ..features._28_keyboard_bot_detection._00_router import (
    router as keyboard_bot_detection_router,
)
from ..features._29_mouse_bot_detection._00_router import (
    router as mouse_bot_detection_router,
)
from ..features._30_bot_detection_call._00_router import (
    router as bot_detection_call_router,
)
from ..features._31_historical_trust._00_router import (
    router as historical_trust_router,
)
from ..features._32_keyboard_vectorization._00_router import (
    router as keyboard_vector_router,
)
from ..features._32_mouse_vectors._00_router import (
    router as mouse_vectors_router,
)
from ..features._33_sdk_decision._00_router import (
    router as sdk_decision_router,
)
from ..features._35_qdrant_admin._00_router import (
    router as qdrant_admin_router,
)

v1_router = APIRouter()

v1_router.include_router(health_router)
v1_router.include_router(ready_router)
v1_router.include_router(image_pipeline_router)
v1_router.include_router(analysis_router)
v1_router.include_router(dataset_router)
v1_router.include_router(orgs_router)
v1_router.include_router(workspaces_router)
v1_router.include_router(api_keys_router)
v1_router.include_router(devices_router)
v1_router.include_router(users_router)
v1_router.include_router(user_uuids_router)
v1_router.include_router(sessions_router)
v1_router.include_router(session_pulses_router)
v1_router.include_router(audit_logs_router)
v1_router.include_router(metrics_events_router)
v1_router.include_router(log_entries_router)
v1_router.include_router(device_alpha_router)
v1_router.include_router(location_alpha_router)
v1_router.include_router(network_alpha_router)
v1_router.include_router(keyboard_alpha_router)
v1_router.include_router(mouse_alpha_router)
v1_router.include_router(telemetry_batches_router)
v1_router.include_router(auth_router)
v1_router.include_router(keyboard_bot_detection_router)
v1_router.include_router(mouse_bot_detection_router)
v1_router.include_router(bot_detection_call_router)
v1_router.include_router(historical_trust_router)
v1_router.include_router(keyboard_vector_router)
v1_router.include_router(mouse_vectors_router)
v1_router.include_router(sdk_decision_router)
v1_router.include_router(qdrant_admin_router)
