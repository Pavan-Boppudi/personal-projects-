"""Pillow-based image decode helpers (deterministic, safe)."""

from __future__ import annotations

import io
from dataclasses import dataclass

from PIL import ExifTags, Image


_AI_TERMS = (
    "aiart",
    "aigen",
    "generated",
    "generative",
    "midjourney",
    "stable diffusion",
    "stablediffusion",
    "diffusion",
    "dall-e",
    "dalle",
    "sdxl",
    "prompt",
    "negative prompt",
    "sampler",
    "steps",
    "seed",
    "cfg",
    "vae",
)

_MAX_TEXT_SCAN = 4000


@dataclass(frozen=True)
class DecodedImage:
    image: Image.Image | None
    format: str | None
    mode: str | None
    size: tuple[int, int] | None
    mime_type: str | None
    exif_present: bool | None
    exif_software: str | None
    exif_datetime: str | None
    png_text_keys: list[str]
    png_text_has_ai_terms: bool
    error: str | None = None


def decode_image(*, image_bytes: bytes) -> DecodedImage:
    try:
        img = Image.open(io.BytesIO(image_bytes))
        img.load()
        fmt = img.format
        mime_type = Image.MIME.get(fmt) if fmt else None
        exif_present, exif_software, exif_datetime = _extract_exif(img)
        png_text_keys, png_text_has_ai_terms = _extract_png_text(img)
        return DecodedImage(
            image=img,
            format=fmt,
            mode=img.mode,
            size=img.size,
            mime_type=mime_type,
            exif_present=exif_present,
            exif_software=exif_software,
            exif_datetime=exif_datetime,
            png_text_keys=png_text_keys,
            png_text_has_ai_terms=png_text_has_ai_terms,
        )
    except Exception as exc:  # noqa: BLE001 - defensive decode
        return DecodedImage(
            image=None,
            format=None,
            mode=None,
            size=None,
            mime_type=None,
            exif_present=None,
            exif_software=None,
            exif_datetime=None,
            png_text_keys=[],
            png_text_has_ai_terms=False,
            error=str(exc),
        )


def _extract_exif(img: Image.Image) -> tuple[bool, str | None, str | None]:
    if not hasattr(img, "getexif"):
        return False, None, None
    try:
        exif = img.getexif()
    except Exception:  # noqa: BLE001
        return False, None, None
    if not exif:
        return False, None, None
    exif_dict = {}
    for tag, value in exif.items():
        name = ExifTags.TAGS.get(tag, tag)
        exif_dict[name] = value
    software = _safe_text(exif_dict.get("Software"))
    datetime_val = _safe_text(
        exif_dict.get("DateTimeOriginal") or exif_dict.get("DateTime")
    )
    return True, software, datetime_val


def _extract_png_text(img: Image.Image) -> tuple[list[str], bool]:
    if (img.format or "").upper() != "PNG":
        return [], False
    keys: set[str] = set()
    text_values: list[str] = []
    info = getattr(img, "info", {}) or {}
    for key, value in info.items():
        if isinstance(key, str):
            keys.add(key)
        if isinstance(value, str):
            text_values.append(value)
    text_map = getattr(img, "text", None)
    if isinstance(text_map, dict):
        for key, value in text_map.items():
            if isinstance(key, str):
                keys.add(key)
            if isinstance(value, str):
                text_values.append(value)
    keys_sorted = sorted(keys)
    haystack = " ".join(keys_sorted + text_values)
    return keys_sorted, _contains_ai_terms(haystack)


def _contains_ai_terms(text: str) -> bool:
    if not text:
        return False
    trimmed = text[:_MAX_TEXT_SCAN].lower()
    return any(term in trimmed for term in _AI_TERMS)


def _safe_text(value: object) -> str | None:
    if value is None:
        return None
    try:
        text = str(value)
    except Exception:  # noqa: BLE001
        return None
    text = text.strip()
    return text or None
