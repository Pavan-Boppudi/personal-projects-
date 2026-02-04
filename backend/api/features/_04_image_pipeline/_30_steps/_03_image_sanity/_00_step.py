"""Step: minimal image sanity checks without heavy dependencies.

This deliberately does not attempt to decode the image; it only validates that the
payload looks like a supported image container (magic bytes).
"""

from __future__ import annotations


_MAGIC: dict[str, bytes] = {
    "jpeg": b"\xFF\xD8\xFF",
    "png": b"\x89PNG\r\n\x1a\n",
    "gif": b"GIF8",
    "webp_riff": b"RIFF",
}


def _looks_like_webp(b: bytes) -> bool:
    # RIFF....WEBP
    return len(b) >= 12 and b.startswith(b"RIFF") and b[8:12] == b"WEBP"


def image_sanity_step(*, image_bytes: bytes, filename: str, content_type: str | None) -> dict:
    b = image_bytes
    kind: str | None = None
    if b.startswith(_MAGIC["png"]):
        kind = "png"
    elif b.startswith(_MAGIC["jpeg"]):
        kind = "jpeg"
    elif b.startswith(_MAGIC["gif"]):
        kind = "gif"
    elif _looks_like_webp(b):
        kind = "webp"

    ok = kind is not None
    return {
        "name": "image_sanity",
        "ok": ok,
        "details": {
            "detected_container": kind,
            "note": "Add real decoding/validation later (Pillow/OpenCV) if needed.",
        },
    }

