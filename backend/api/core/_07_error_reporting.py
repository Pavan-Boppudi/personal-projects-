"""Error reporting integration placeholder."""

from __future__ import annotations

from ._00_settings import Settings


def init_error_reporting(settings: Settings) -> None:
    """Hook for error reporting services (Sentry, etc.).

    Keep this minimal for now; production setups can add DSN-based wiring.
    """

    _ = settings
