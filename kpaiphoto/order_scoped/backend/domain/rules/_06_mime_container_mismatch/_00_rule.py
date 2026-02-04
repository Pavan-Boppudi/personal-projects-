"""FACT[B] rule: MIME type mismatches magic-byte container."""

from __future__ import annotations


RULE_ID = "MIME_CONTAINER_MISMATCH_V1"
CATEGORY = "metadata"
RELIABILITY_CLASS = "FACT[B]"

_MIME_TO_CONTAINER = {
    "image/jpeg": "jpeg",
    "image/png": "png",
    "image/webp": "webp",
}


def evaluate(*, signals: dict) -> dict:
    mime_type = signals.get("mime_type")
    container = signals.get("container")
    if not mime_type or not container or container == "unknown":
        return {"triggered": False, "strength": 0.0, "notes": "Missing MIME/container."}
    expected = _MIME_TO_CONTAINER.get(mime_type.lower())
    if not expected:
        return {"triggered": False, "strength": 0.0, "notes": "MIME not in map."}
    triggered = expected != container
    return {
        "triggered": bool(triggered),
        "strength": 1.0 if triggered else 0.0,
        "notes": f"mime={mime_type} container={container} expected={expected}",
    }
