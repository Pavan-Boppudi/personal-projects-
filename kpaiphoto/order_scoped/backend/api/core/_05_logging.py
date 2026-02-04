"""Logging configuration.

Keep logging setup out of business logic modules. Prefer structured key/value logs so
production log systems can index and search fields.
"""

from __future__ import annotations

import logging
import sys


def configure_logging(level: str) -> None:
    """Configure root logging once."""
    logging.basicConfig(
        level=getattr(logging, level.upper(), logging.INFO),
        stream=sys.stdout,
        format="%(asctime)s %(levelname)s %(name)s %(message)s",
    )
