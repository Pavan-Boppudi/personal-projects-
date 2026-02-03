"""Session model."""

from __future__ import annotations

from datetime import datetime

from sqlalchemy import Boolean, ForeignKey, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.types import JSON

from ._00_base import Base, TimestampMixin, UUID_TYPE


class Session(Base, TimestampMixin):
    """User session record."""

    __tablename__ = "sessions"
    __table_args__ = (
        UniqueConstraint("workspace_id", "session_id", name="uq_session_workspace_id"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    session_id: Mapped[str] = mapped_column(String(128), nullable=False)
    started_at: Mapped[datetime | None] = mapped_column(nullable=True)
    last_seen_at: Mapped[datetime | None] = mapped_column(nullable=True)
    session_metadata: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)
    anomalous_label: Mapped[bool | None] = mapped_column(Boolean, nullable=True)

    org_id: Mapped[str] = mapped_column(UUID_TYPE, ForeignKey("orgs.org_uuid"), nullable=False)
    workspace_id: Mapped[str] = mapped_column(UUID_TYPE, ForeignKey("workspaces.workspace_uuid"), nullable=False)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False)

    org = relationship("Org", back_populates="sessions")
    workspace = relationship("Workspace", back_populates="sessions")
    user = relationship("User", back_populates="sessions")
    pulses = relationship(
        "SessionPulse", back_populates="session", cascade="all, delete-orphan"
    )
