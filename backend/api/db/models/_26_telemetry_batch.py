"""Telemetry batch model."""

from __future__ import annotations

from sqlalchemy import ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.types import JSON

from ._00_base import Base, TimestampMixin, UUID_TYPE


class TelemetryBatch(Base, TimestampMixin):
    """Unified telemetry payload batches."""

    __tablename__ = "telemetry_batches"

    id: Mapped[int] = mapped_column(primary_key=True)
    device_client_id: Mapped[str] = mapped_column(String(128), nullable=False)
    session_id: Mapped[str] = mapped_column(String(128), nullable=False)
    session_pulse: Mapped[int] = mapped_column(nullable=False)
    mode: Mapped[str] = mapped_column(String(32), nullable=False)
    action: Mapped[str | None] = mapped_column(String(128), nullable=True)
    payload: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)

    org_id: Mapped[str] = mapped_column(UUID_TYPE, ForeignKey("orgs.org_uuid"), nullable=False)
    workspace_id: Mapped[str] = mapped_column(UUID_TYPE, ForeignKey("workspaces.workspace_uuid"), nullable=False)

    org = relationship("Org", back_populates="telemetry_batches")
    workspace = relationship("Workspace", back_populates="telemetry_batches")
