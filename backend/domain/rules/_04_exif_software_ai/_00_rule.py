"""IND[D] rule: EXIF software tag includes AI-generator terms (weak signal)."""

from __future__ import annotations


RULE_ID = "EXIF_SOFTWARE_AI_V1"
CATEGORY = "metadata"
RELIABILITY_CLASS = "IND[D]"

_AI_SOFTWARE_TERMS = (
    "midjourney",
    "stable diffusion",
    "stablediffusion",
    "sdxl",
    "dall-e",
    "dalle",
    "firefly",
    "runway",
    "comfyui",
    "automatic1111",
    "invokeai",
)


def evaluate(*, signals: dict) -> dict:
    software = (signals.get("exif_software") or "").lower()
    if not software:
        return {"triggered": False, "strength": 0.0, "notes": "No EXIF software tag."}
    triggered = any(term in software for term in _AI_SOFTWARE_TERMS)
    return {
        "triggered": bool(triggered),
        "strength": 0.4 if triggered else 0.0,
        "notes": f"EXIF software tag contains '{software}'" if triggered else "Software tag present but benign.",
    }
