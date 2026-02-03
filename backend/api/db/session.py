"""Backward-compatible DB session import.

This shim preserves older import paths used by feature routers.
"""

from ._05_session import get_db  # re-export

__all__ = ["get_db"]
