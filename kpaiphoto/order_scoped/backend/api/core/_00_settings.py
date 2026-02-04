"""Application settings.

Best practices:
- Centralize configuration in one place.
- Read from environment variables (12-factor).
- Keep defaults safe and development-friendly.
"""

from __future__ import annotations

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Environment-driven configuration for the service."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
    )

    # Service identity
    APP_NAME: str = "ordered-backend"
    APP_VERSION: str = "0.1.0"

    # Observability
    LOG_LEVEL: str = "INFO"

    # CORS (for local Next.js dev, etc.)
    # Comma-separated list of allowed origins.
    CORS_ALLOW_ORIGINS: str = "http://localhost:3005,http://127.0.0.1:3005"

    # Storage
    DATA_DIR: str = "./.data"

    # Intake limits
    MAX_UPLOAD_BYTES: int = 20 * 1024 * 1024  # 20 MiB
    MAX_IMAGE_PIXELS: int = 24_000_000  # e.g. 6000x4000
    MAX_IMAGE_DIMENSION: int = 12_000
    MAX_CONTEXT_BYTES: int = 16 * 1024  # 16 KiB

    # URL ingestion (high-risk surface area)
    URL_INGESTION_ENABLED: bool = True
    URL_INGESTION_MAX_BYTES: int = 20 * 1024 * 1024
    URL_INGESTION_MAX_REDIRECTS: int = 3
    URL_INGESTION_TIMEOUT_SECONDS: float = 5.0
    URL_INGESTION_HTTPS_ONLY: bool = True
    URL_INGESTION_BLOCK_PRIVATE_IPS: bool = True

    # Analysis execution
    # sync | async
    ANALYSIS_EXECUTION_MODE: str = "async"

    # Rate limiting
    RATE_LIMIT_MODE: str = "in_memory"  # in_memory | disabled | redis (placeholder)
    RATE_LIMIT_REQUESTS: int = 60
    RATE_LIMIT_WINDOW_SECONDS: int = 60


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return cached settings (avoid re-parsing env on every import)."""
    return Settings()
