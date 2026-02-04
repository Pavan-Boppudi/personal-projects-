"""Magic-byte sniffing and dimension parsing (PNG/JPEG/WebP)."""

from __future__ import annotations

import struct

from backend.domain.images._00_types import ImageFacts


def sniff_image_facts(image_bytes: bytes) -> ImageFacts:
    if image_bytes.startswith(b"\x89PNG\r\n\x1a\n"):
        w, h = _png_dimensions(image_bytes)
        return ImageFacts(container="png", width=w, height=h)
    if image_bytes.startswith(b"\xFF\xD8\xFF"):
        w, h = _jpeg_dimensions(image_bytes)
        return ImageFacts(container="jpeg", width=w, height=h)
    if _looks_like_webp(image_bytes):
        w, h = _webp_dimensions(image_bytes)
        return ImageFacts(container="webp", width=w, height=h)
    return ImageFacts(container="unknown", width=None, height=None)


def _png_dimensions(b: bytes) -> tuple[int | None, int | None]:
    # PNG signature (8) then IHDR chunk: length(4) type(4) data(13) crc(4).
    if len(b) < 33:
        return None, None
    try:
        # IHDR starts at offset 8; type at 12.
        chunk_type = b[12:16]
        if chunk_type != b"IHDR":
            return None, None
        width = struct.unpack(">I", b[16:20])[0]
        height = struct.unpack(">I", b[20:24])[0]
        return int(width), int(height)
    except Exception:  # noqa: BLE001 - defensive parsing
        return None, None


def _jpeg_dimensions(b: bytes) -> tuple[int | None, int | None]:
    # Parse segments until SOF0/SOF2 encountered.
    i = 2  # after SOI
    max_steps = 2000
    steps = 0
    try:
        while i + 4 < len(b) and steps < max_steps:
            steps += 1
            if b[i] != 0xFF:
                i += 1
                continue
            # Skip fill bytes 0xFF
            while i < len(b) and b[i] == 0xFF:
                i += 1
            if i >= len(b):
                break
            marker = b[i]
            i += 1
            # Standalone markers
            if marker in (0xD8, 0xD9):  # SOI, EOI
                continue
            if i + 2 > len(b):
                break
            seg_len = struct.unpack(">H", b[i : i + 2])[0]
            if seg_len < 2:
                return None, None
            seg_start = i + 2
            seg_end = seg_start + (seg_len - 2)
            if seg_end > len(b):
                return None, None
            if marker in (0xC0, 0xC2):  # SOF0 / SOF2
                if seg_start + 7 > len(b):
                    return None, None
                height = struct.unpack(">H", b[seg_start + 1 : seg_start + 3])[0]
                width = struct.unpack(">H", b[seg_start + 3 : seg_start + 5])[0]
                return int(width), int(height)
            i = seg_end
    except Exception:  # noqa: BLE001 - defensive parsing
        return None, None
    return None, None


def _looks_like_webp(b: bytes) -> bool:
    return len(b) >= 12 and b.startswith(b"RIFF") and b[8:12] == b"WEBP"


def _webp_dimensions(b: bytes) -> tuple[int | None, int | None]:
    # Try VP8X first (extended header).
    idx = b.find(b"VP8X")
    if idx != -1 and idx + 14 <= len(b):
        # VP8X chunk: 4 bytes type, 4 bytes chunk size, 1 byte flags, 3 bytes width-1, 3 bytes height-1.
        try:
            w_minus_1 = int.from_bytes(b[idx + 8 : idx + 11], "little")
            h_minus_1 = int.from_bytes(b[idx + 11 : idx + 14], "little")
            return w_minus_1 + 1, h_minus_1 + 1
        except Exception:  # noqa: BLE001
            return None, None
    # Fallback: unknown.
    return None, None

