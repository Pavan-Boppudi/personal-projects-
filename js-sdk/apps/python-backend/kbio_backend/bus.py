import asyncio
from typing import Any, Set


class EventBus:
    def __init__(self) -> None:
        self._subscribers: Set[asyncio.Queue[Any]] = set()

    def publish(self, event: Any) -> None:
        for q in list(self._subscribers):
            try:
                q.put_nowait(event)
            except Exception:
                # best-effort
                pass

    def subscribe(self) -> asyncio.Queue[Any]:
        q: asyncio.Queue[Any] = asyncio.Queue(maxsize=100)
        self._subscribers.add(q)
        return q

    def unsubscribe(self, q: asyncio.Queue[Any]) -> None:
        self._subscribers.discard(q)


bus = EventBus()

