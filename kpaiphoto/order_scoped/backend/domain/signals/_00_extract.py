"""Extract deterministic signals from image bytes (v1)."""

from __future__ import annotations

import hashlib

from backend.domain.images._10_sniff import sniff_image_facts
from backend.domain.images._40_signal_extract import extract_image_signals


SIGNAL_SCHEMA_VERSION = "v1"


def extract_signals(*, image_bytes: bytes) -> dict:
    facts = sniff_image_facts(image_bytes)
    sha256 = hashlib.sha256(image_bytes).hexdigest()
    image_signals = extract_image_signals(
        image_bytes=image_bytes, width=facts.width, height=facts.height
    )
    return {
        "signal_schema_version": SIGNAL_SCHEMA_VERSION,
        "sha256": sha256,
        "container": facts.container,
        "width": facts.width,
        "height": facts.height,
        **image_signals,
    }
