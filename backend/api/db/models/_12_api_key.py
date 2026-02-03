"""API key model."""

from __future__ import annotations

from datetime import datetime

from sqlalchemy import ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.types import JSON

from ._00_base import Base, TimestampMixin, UUID_TYPE


class ApiKey(Base, TimestampMixin):
    """API key record. Store only hashed keys in production."""

    __tablename__ = "api_keys"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    key_prefix: Mapped[str] = mapped_column(String(16), nullable=False)
    key_hash: Mapped[str] = mapped_column(String(128), nullable=False)
    key_metadata: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)
    revoked_at: Mapped[datetime | None] = mapped_column(nullable=True)

    org_id: Mapped[str] = mapped_column(UUID_TYPE, ForeignKey("orgs.org_uuid"), nullable=False)
    workspace_id: Mapped[str | None] = mapped_column(
        UUID_TYPE, ForeignKey("workspaces.workspace_uuid"), nullable=True
    )

    org = relationship("Org", back_populates="api_keys")
    workspace = relationship("Workspace", back_populates="api_keys")
