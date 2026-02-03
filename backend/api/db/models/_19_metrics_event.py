"""Metrics event model."""

from __future__ import annotations

from sqlalchemy import ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.types import JSON

from ._00_base import Base, TimestampMixin, UUID_TYPE


class MetricsEvent(Base, TimestampMixin):
    """Time series metric events."""

    __tablename__ = "metrics_events"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    value: Mapped[float] = mapped_column(nullable=False)
    tags: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)

    org_id: Mapped[str] = mapped_column(UUID_TYPE, ForeignKey("orgs.org_uuid"), nullable=False)
    workspace_id: Mapped[str] = mapped_column(UUID_TYPE, ForeignKey("workspaces.workspace_uuid"), nullable=False)

    org = relationship("Org", back_populates="metrics_events")
    workspace = relationship("Workspace", back_populates="metrics_events")
