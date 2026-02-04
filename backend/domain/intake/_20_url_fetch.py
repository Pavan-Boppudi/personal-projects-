"""URL ingestion with conservative SSRF protections (no extra deps)."""

from __future__ import annotations

import ipaddress
import socket
import time
import urllib.error
import urllib.parse
import urllib.request

from backend.domain.errors._00_api_error import ApiError
from backend.domain.errors import _10_error_codes as codes


def fetch_image_by_url(
    *,
    url: str,
    https_only: bool,
    block_private_ips: bool,
    max_bytes: int,
    max_redirects: int,
    timeout_seconds: float,
) -> bytes:
    url = url.strip()
    parsed = _parse_and_validate_url(url, https_only=https_only)

    current = parsed.geturl()
    redirects = 0
    deadline = time.time() + float(timeout_seconds)

    while True:
        if redirects > max_redirects:
            raise ApiError(http_status=400, error_code=codes.TOO_MANY_REDIRECTS, message="Too many redirects.")

        _enforce_host_ip_policy(current, block_private_ips=block_private_ips)
        req = urllib.request.Request(current, headers={"User-Agent": "kaidetect/0.1"})

        try:
            with urllib.request.urlopen(req, timeout=max(0.1, deadline - time.time())) as resp:
                status = getattr(resp, "status", 200)
                # Redirects: handle explicitly to re-check policies for each hop.
                if status in (301, 302, 303, 307, 308):
                    loc = resp.headers.get("Location")
                    if not loc:
                        raise ApiError(http_status=400, error_code=codes.URL_FETCH_FAILED, message="Redirect without Location.")
                    current = urllib.parse.urljoin(current, loc)
                    redirects += 1
                    continue

                return _read_bounded(resp, max_bytes=max_bytes)
        except urllib.error.HTTPError as e:
            if e.code in (301, 302, 303, 307, 308):
                loc = e.headers.get("Location")
                if not loc:
                    raise ApiError(http_status=400, error_code=codes.URL_FETCH_FAILED, message="Redirect without Location.") from e
                current = urllib.parse.urljoin(current, loc)
                redirects += 1
                continue
            raise ApiError(http_status=400, error_code=codes.URL_FETCH_FAILED, message="URL fetch failed.") from e
        except (urllib.error.URLError, socket.timeout) as e:
            raise ApiError(http_status=400, error_code=codes.URL_FETCH_TIMEOUT, message="URL fetch timed out.") from e


def _parse_and_validate_url(url: str, *, https_only: bool) -> urllib.parse.ParseResult:
    try:
        parsed = urllib.parse.urlsplit(url)
    except Exception as e:  # noqa: BLE001
        raise ApiError(http_status=400, error_code=codes.INVALID_URL, message="Invalid URL.") from e

    if parsed.username or parsed.password:
        raise ApiError(http_status=400, error_code=codes.INVALID_URL, message="URL userinfo is not allowed.")
    if not parsed.scheme or not parsed.netloc:
        raise ApiError(http_status=400, error_code=codes.INVALID_URL, message="Invalid URL.")
    if https_only and parsed.scheme.lower() != "https":
        raise ApiError(http_status=400, error_code=codes.INVALID_URL_SCHEME, message="Only https:// URLs are allowed.")
    if parsed.scheme.lower() not in ("https", "http"):
        raise ApiError(http_status=400, error_code=codes.INVALID_URL_SCHEME, message="Unsupported URL scheme.")
    return parsed


def _enforce_host_ip_policy(url: str, *, block_private_ips: bool) -> None:
    if not block_private_ips:
        return
    host = urllib.parse.urlsplit(url).hostname
    if not host:
        raise ApiError(http_status=400, error_code=codes.INVALID_URL, message="Invalid URL.")
    try:
        infos = socket.getaddrinfo(host, None)
    except Exception as e:  # noqa: BLE001
        raise ApiError(http_status=400, error_code=codes.URL_FETCH_FAILED, message="DNS resolution failed.") from e
    for info in infos:
        ip = info[4][0]
        ip_obj = ipaddress.ip_address(ip)
        if (
            ip_obj.is_private
            or ip_obj.is_loopback
            or ip_obj.is_link_local
            or ip_obj.is_reserved
            or ip_obj.is_multicast
        ):
            raise ApiError(http_status=400, error_code=codes.URL_BLOCKED, message="URL target is blocked.")


def _read_bounded(resp, *, max_bytes: int) -> bytes:
    out = bytearray()
    while True:
        chunk = resp.read(64 * 1024)
        if not chunk:
            break
        out.extend(chunk)
        if len(out) > max_bytes:
            raise ApiError(http_status=400, error_code=codes.REMOTE_PAYLOAD_TOO_LARGE, message="Remote payload too large.")
    return bytes(out)

