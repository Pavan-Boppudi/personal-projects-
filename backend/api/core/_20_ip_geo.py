"""IP extraction + geo lookup helpers (server-side)."""

from __future__ import annotations

import json
import os
import urllib.request

from fastapi import Request


def resolve_client_ip(request: Request) -> str | None:
    """Best-effort client IP extraction using common proxy headers."""
    header_candidates = (
        "cf-connecting-ip",
        "true-client-ip",
        "x-real-ip",
        "x-client-ip",
        "x-forwarded-for",
        "X-Forwarded-For",
    )
    for header in header_candidates:
        raw = request.headers.get(header)
        if raw:
            # X-Forwarded-For may contain a list. Pick the first hop.
            return raw.split(",")[0].strip()
    return request.client.host if request.client else None


def _build_geo_url(ip_address: str) -> str | None:
    url_template = os.getenv("KBIO_IP_GEO_URL")
    if url_template:
        return url_template.format(ip=ip_address)

    ipinfo_token = os.getenv("KBIO_IPINFO_TOKEN")
    if ipinfo_token:
        return f"https://ipinfo.io/{ip_address}?token={ipinfo_token}"

    ipapi_token = os.getenv("KBIO_IPAPI_TOKEN")
    if ipapi_token:
        return f"https://api.ipapi.com/{ip_address}?access_key={ipapi_token}"

    return None


def lookup_ip_geo(ip_address: str | None) -> dict | None:
    """Lookup IP geo data using configured provider (if any)."""
    if not ip_address:
        return None

    url = _build_geo_url(ip_address)
    if not url:
        return None

    timeout_s = float(os.getenv("KBIO_IP_GEO_TIMEOUT_S", "2.0"))
    try:
        with urllib.request.urlopen(url, timeout=timeout_s) as response:
            payload = response.read().decode("utf-8")
            return json.loads(payload)
    except Exception:
        return None
