"""Upload validation: type sniffing + size/dimension bounds."""

from __future__ import annotations

from backend.domain.errors._00_api_error import ApiError
from backend.domain.errors import _10_error_codes as codes
from backend.domain.images._10_sniff import sniff_image_facts


_ALLOWED_CONTAINERS: set[str] = {"jpeg", "png", "webp"}


def validate_upload_bytes(
    *,
    image_bytes: bytes,
    max_bytes: int,
    max_pixels: int,
    max_dimension: int,
) -> dict:
    if not image_bytes:
        raise ApiError(http_status=400, error_code=codes.EMPTY_UPLOAD, message="Empty upload.")
    if len(image_bytes) > max_bytes:
        raise ApiError(http_status=413, error_code=codes.UPLOAD_TOO_LARGE, message="Upload too large.")

    facts = sniff_image_facts(image_bytes)
    if facts.container not in _ALLOWED_CONTAINERS:
        raise ApiError(
            http_status=415,
            error_code=codes.UNSUPPORTED_MEDIA_TYPE,
            message="Unsupported media type (allowed: JPEG, PNG, WebP).",
            details={"detected_container": facts.container},
        )
    if facts.width is None or facts.height is None:
        raise ApiError(
            http_status=400,
            error_code=codes.IMAGE_DIMENSIONS_UNKNOWN,
            message="Could not determine image dimensions safely.",
            details={"detected_container": facts.container},
        )
    if facts.width > max_dimension or facts.height > max_dimension:
        raise ApiError(
            http_status=400,
            error_code=codes.IMAGE_DIMENSION_TOO_LARGE,
            message="Image dimensions exceed limit.",
            details={"width": facts.width, "height": facts.height, "max_dimension": max_dimension},
        )
    pixels = facts.pixels or 0
    if pixels > max_pixels:
        raise ApiError(
            http_status=400,
            error_code=codes.IMAGE_TOO_LARGE_PIXELS,
            message="Image pixel count exceeds limit.",
            details={"width": facts.width, "height": facts.height, "max_pixels": max_pixels},
        )

    return {
        "container": facts.container,
        "width": facts.width,
        "height": facts.height,
        "pixels": pixels,
        "size_bytes": len(image_bytes),
    }

