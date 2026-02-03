"""Device alpha telemetry model."""

from __future__ import annotations

from sqlalchemy import ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.types import JSON

from ._00_base import Base, TimestampMixin, UUID_TYPE


class DeviceAlpha(Base, TimestampMixin):
    """Device telemetry snapshots for future intelligence."""

    __tablename__ = "device_alpha"

    id: Mapped[int] = mapped_column(primary_key=True)
    device_client_id: Mapped[str] = mapped_column(String(128), nullable=False)
    fingerprint_id: Mapped[str] = mapped_column(String(128), nullable=False)
    device_alpha_payload: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)

    org_id: Mapped[str] = mapped_column(UUID_TYPE, ForeignKey("orgs.org_uuid"), nullable=False)
    workspace_id: Mapped[str] = mapped_column(UUID_TYPE, ForeignKey("workspaces.workspace_uuid"), nullable=False)

    org = relationship("Org", back_populates="device_alpha")
    workspace = relationship("Workspace", back_populates="device_alpha")
