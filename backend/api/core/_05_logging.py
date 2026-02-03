"""Logging configuration with request-id enrichment."""

from __future__ import annotations

import atexit
import logging
import queue
from contextvars import ContextVar
from logging.handlers import QueueHandler, QueueListener

_request_id_ctx: ContextVar[str] = ContextVar("request_id", default="-")


def set_request_id(request_id: str) -> None:
    """Set the request id for the current context."""

    _request_id_ctx.set(request_id)


def get_request_id() -> str:
    """Return the current request id for logging purposes."""

    return _request_id_ctx.get()


class RequestIdFilter(logging.Filter):
    """Inject request id into log records."""

    def filter(self, record: logging.LogRecord) -> bool:
        record.request_id = get_request_id()
        return True


class NonBlockingQueueHandler(QueueHandler):
    """Queue handler that drops logs when the queue is full."""

    def enqueue(self, record: logging.LogRecord) -> None:
        try:
            self.queue.put_nowait(record)
        except queue.Full:
            # Drop log records rather than blocking the request path.
            return


def setup_logging() -> None:
    """Configure application-wide logging.

    Keeps configuration minimal but structured enough for production use.
    """
    root_logger = logging.getLogger()
    if getattr(root_logger, "_kbio_logging_configured", False):
        return
    old_factory = logging.getLogRecordFactory()

    def _record_factory(*args, **kwargs):  # type: ignore[override]
        record = old_factory(*args, **kwargs)
        if not hasattr(record, "request_id"):
            record.request_id = get_request_id()
        return record

    logging.setLogRecordFactory(_record_factory)
    log_queue: queue.Queue[logging.LogRecord] = queue.Queue(maxsize=10_000)
    queue_handler = NonBlockingQueueHandler(log_queue)
    queue_handler.addFilter(RequestIdFilter())

    stream_handler = logging.StreamHandler()
    stream_handler.setFormatter(
        logging.Formatter(
            "%(asctime)s %(levelname)s %(name)s "
            "request_id=%(request_id)s %(message)s"
        )
    )

    listener = QueueListener(log_queue, stream_handler)
    listener.start()
    atexit.register(listener.stop)

    root_logger.handlers = [queue_handler]
    root_logger.setLevel(logging.INFO)
    root_logger._kbio_logging_configured = True  # type: ignore[attr-defined]
