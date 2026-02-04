"""Rate limiting dependency.

Important production notes:
- An in-memory limiter is *per pod*. With Horizontal Pod Autoscaling (HPA), each pod
  will enforce limits independently. This may be acceptable for prototypes but not
  for strict global limits.
- For production, use a shared store (commonly Redis) and key by API key/user id.

This template keeps the interface clean so you can swap implementations later.
"""

from __future__ import annotations

import threading
import time
from dataclasses import dataclass

from fastapi import HTTPException, Request

from backend.api.core._00_settings import get_settings


@dataclass(frozen=True)
class RateLimitDecision:
    allowed: bool
    remaining: int
    reset_epoch_seconds: int


class InMemoryFixedWindowRateLimiter:
    """Fixed-window rate limiter (process-local)."""

    def __init__(self, *, capacity: int, window_seconds: int) -> None:
        self._capacity = int(capacity)
        self._window_seconds = int(window_seconds)
        self._lock = threading.Lock()
        self._buckets: dict[tuple[str, int], int] = {}

    def _window_start(self, now: float) -> int:
        return int(now // self._window_seconds) * self._window_seconds

    def allow(self, key: str, now: float | None = None) -> RateLimitDecision:
        now = time.time() if now is None else float(now)
        window_start = self._window_start(now)
        bucket_key = (key, window_start)
        reset_at = window_start + self._window_seconds

        with self._lock:
            used = self._buckets.get(bucket_key, 0)
            if used >= self._capacity:
                return RateLimitDecision(False, 0, reset_at)
            used += 1
            self._buckets[bucket_key] = used
            remaining = max(0, self._capacity - used)
            return RateLimitDecision(True, remaining, reset_at)


def _rate_limit_key(request: Request) -> str:
    # Best-effort client key. For production, prefer API keys / user IDs.
    host = getattr(request.client, "host", None) or "unknown"
    return f"ip:{host}"


_settings = get_settings()
_limiter = InMemoryFixedWindowRateLimiter(
    capacity=_settings.RATE_LIMIT_REQUESTS,
    window_seconds=_settings.RATE_LIMIT_WINDOW_SECONDS,
)


def rate_limit_dependency(request: Request) -> None:
    """FastAPI dependency that enforces a basic rate limit."""
    settings = get_settings()
    if settings.RATE_LIMIT_MODE == "disabled":
        return

    if settings.RATE_LIMIT_MODE != "in_memory":
        # Placeholder for a future Redis/shared-store implementation.
        return

    key = _rate_limit_key(request)
    decision = _limiter.allow(key)
    if not decision.allowed:
        raise HTTPException(
            status_code=429,
            detail={
                "error": {
                    "code": "rate_limited",
                    "message": "Too many requests.",
                    "reset_epoch_seconds": decision.reset_epoch_seconds,
                }
            },
        )
