"""Application settings and environment configuration."""

from __future__ import annotations

from pathlib import Path
from functools import lru_cache
from urllib.parse import unquote

from pydantic import AliasChoices, Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


REPO_ROOT = Path(__file__).resolve().parents[3]
DEFAULT_ENV_FILE = REPO_ROOT / ".env"


class Settings(BaseSettings):
    """Strongly-typed settings for the API service."""

    model_config = SettingsConfigDict(
        env_file=(DEFAULT_ENV_FILE, ".env"),
        env_ignore_empty=True,
        populate_by_name=True,
        extra="ignore",
    )

    api_v1_prefix: str = Field(default="/v1", alias="API_V1_PREFIX")
    database_url: str = Field(
        default=f"sqlite:///{(REPO_ROOT / 'backend/data/app.db').as_posix()}",
        alias="DATABASE_URL",
        description="SQLAlchemy database URL.",
    )
    database_schema: str = Field(
        default="kbio",
        description="Default database schema name for Postgres.",
    )
    postgres_host: str | None = Field(
        default=None, validation_alias=AliasChoices("POSTGRES_HOST", "DB_HOST")
    )
    postgres_port: int = Field(
        default=5432, validation_alias=AliasChoices("POSTGRES_PORT", "DB_PORT")
    )
    postgres_db: str | None = Field(
        default=None, validation_alias=AliasChoices("POSTGRES_DB", "DB_DATABASE")
    )
    postgres_user: str | None = Field(
        default=None, validation_alias=AliasChoices("POSTGRES_USER", "DB_USERNAME")
    )
    postgres_password: str | None = Field(
        default=None, validation_alias=AliasChoices("POSTGRES_PASSWORD", "DB_PASSWORD")
    )
    db_admin_username: str | None = Field(
        default=None, validation_alias=AliasChoices("DB_ADMIN_USERNAME",)
    )
    db_admin_password: str | None = Field(
        default=None, validation_alias=AliasChoices("DB_ADMIN_PASSWORD",)
    )
    postgres_use_ssl: bool = Field(
        default=False, validation_alias=AliasChoices("POSTGRES_USE_SSL", "DB_USE_SSL")
    )
    postgres_pool_size: int = Field(default=5, alias="POSTGRES_POOL_SIZE")
    postgres_max_overflow: int = Field(default=0, alias="POSTGRES_MAX_OVERFLOW")
    postgres_pool_timeout: int = Field(default=30, alias="POSTGRES_POOL_TIMEOUT")
    postgres_pool_recycle: int = Field(default=1800, alias="POSTGRES_POOL_RECYCLE")
    sqlite_foreign_keys: bool = Field(
        default=True,
        alias="SQLITE_FOREIGN_KEYS",
        description="Enable foreign key enforcement in SQLite.",
    )
    rate_limit_per_minute: int = Field(
        default=120,
        alias="RATE_LIMIT_PER_MINUTE",
        description="Requests per minute.",
    )
    cors_allow_origins: list[str] = Field(
        default=["*"],
        alias="CORS_ALLOW_ORIGINS",
        description="CORS allowed origins.",
    )
    # Storage
    data_dir: str = Field(
        default=str(REPO_ROOT / "backend" / "data"),
        alias="DATA_DIR",
        description="Base directory for persisted uploads and artifacts.",
    )
    # Intake limits
    max_upload_bytes: int = Field(default=20 * 1024 * 1024, alias="MAX_UPLOAD_BYTES")
    max_image_pixels: int = Field(default=24_000_000, alias="MAX_IMAGE_PIXELS")
    max_image_dimension: int = Field(default=12_000, alias="MAX_IMAGE_DIMENSION")
    max_context_bytes: int = Field(default=16 * 1024, alias="MAX_CONTEXT_BYTES")
    # URL ingestion (high-risk surface area)
    url_ingestion_enabled: bool = Field(default=True, alias="URL_INGESTION_ENABLED")
    url_ingestion_max_bytes: int = Field(default=20 * 1024 * 1024, alias="URL_INGESTION_MAX_BYTES")
    url_ingestion_max_redirects: int = Field(default=3, alias="URL_INGESTION_MAX_REDIRECTS")
    url_ingestion_timeout_seconds: float = Field(default=5.0, alias="URL_INGESTION_TIMEOUT_SECONDS")
    url_ingestion_https_only: bool = Field(default=True, alias="URL_INGESTION_HTTPS_ONLY")
    url_ingestion_block_private_ips: bool = Field(default=True, alias="URL_INGESTION_BLOCK_PRIVATE_IPS")
    # Analysis execution
    analysis_execution_mode: str = Field(default="async", alias="ANALYSIS_EXECUTION_MODE")
    request_id_header: str = Field(
        default="X-Request-Id", alias="REQUEST_ID_HEADER"
    )
    otel_enabled: bool = Field(default=False, alias="OTEL_ENABLED")
    service_name: str = Field(default="kbio-backend", alias="SERVICE_NAME")
    qdrant_url: str | None = Field(default=None, alias="QDRANT_URL")
    qdrant_api_key: str | None = Field(default=None, alias="QDRANT_API_KEY")
    qdrant_collection: str = Field(default="kbio_vectors", alias="QDRANT_COLLECTION")
    qdrant_enabled: bool = Field(default=True, alias="QDRANT_ENABLED")
    admin_api_key: str | None = Field(default=None, alias="ADMIN_API_KEY")
    database_type: str = Field(default="sqlite", alias="DATABASE_TYPE")

    @staticmethod
    def _normalize_secret(value: str | None) -> str | None:
        if value is None:
            return value
        cleaned = value.strip()
        if len(cleaned) >= 2 and cleaned[0] == cleaned[-1] and cleaned[0] in {"'", '"'}:
            cleaned = cleaned[1:-1]
        if "%" in cleaned:
            decoded = unquote(cleaned)
            return decoded or cleaned
        return cleaned

    @field_validator("postgres_password", mode="before")
    @classmethod
    def _decode_postgres_password(cls, value: str | None) -> str | None:
        return cls._normalize_secret(value)

    @field_validator("db_admin_password", mode="before")
    @classmethod
    def _decode_admin_password(cls, value: str | None) -> str | None:
        return cls._normalize_secret(value)

    @field_validator("database_schema", mode="before")
    @classmethod
    def _force_database_schema(cls, value: str | None) -> str:
        return "kbio"


settings = Settings()


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
