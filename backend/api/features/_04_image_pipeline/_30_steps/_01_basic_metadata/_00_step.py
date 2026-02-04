"""Step: basic metadata extracted from the upload."""

from __future__ import annotations


def basic_metadata_step(*, image_bytes: bytes, filename: str, content_type: str | None) -> dict:
    return {
        "name": "basic_metadata",
        "ok": True,
        "details": {
            "filename": filename,
            "content_type": content_type,
            "size_bytes": len(image_bytes),
        },
    }

