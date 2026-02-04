"""Step: compute SHA-256 of the uploaded bytes (useful for dedupe/traceability)."""

from __future__ import annotations

import hashlib


def sha256_step(*, image_bytes: bytes, filename: str, content_type: str | None) -> dict:
    digest = hashlib.sha256(image_bytes).hexdigest()
    return {
        "name": "sha256",
        "ok": True,
        "details": {
            "sha256": digest,
        },
    }

