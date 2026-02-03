"""Simple in-memory rate limiting middleware."""

from __future__ import annotations

import time
from collections import defaultdict, deque
from typing import Deque, DefaultDict, Iterable

from fastapi import Request
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.responses import JSONResponse


class RateLimitMiddleware(BaseHTTPMiddleware):
    """Apply a naive in-memory rate limit per client IP.

    For production scale, replace this with a shared store (Redis, etc.).
    """

    def __init__(self, app, requests_per_minute: int, excluded_paths: Iterable[str]):
        super().__init__(app)
        self._limit = max(1, requests_per_minute)
        self._window_seconds = 60
        self._events: DefaultDict[str, Deque[float]] = defaultdict(deque)
        self._excluded_paths = set(excluded_paths)

    async def dispatch(self, request: Request, call_next):
        if request.url.path in self._excluded_paths:
            return await call_next(request)

        now = time.time()
        ip = request.client.host if request.client else "unknown"
        events = self._events[ip]
        cutoff = now - self._window_seconds
        while events and events[0] < cutoff:
            events.popleft()
        if len(events) >= self._limit:
            return JSONResponse(
                status_code=429,
                content={
                    "detail": "Rate limit exceeded. Please retry shortly.",
                    "limit_per_minute": self._limit,
                },
            )
        events.append(now)
        return await call_next(request)
