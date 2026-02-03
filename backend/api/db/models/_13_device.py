"""Device model."""

from __future__ import annotations

from sqlalchemy import ForeignKey, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.types import JSON

from ._00_base import Base, TimestampMixin, UUID_TYPE


class Device(Base, TimestampMixin):
    """Device records with client-provided and server-generated ids."""

    __tablename__ = "devices"
    __table_args__ = (
        UniqueConstraint(
            "workspace_id", "device_client_id", name="uq_device_workspace_client_id"
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    device_client_id: Mapped[str] = mapped_column(String(128), nullable=False)
    device_data: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)

    org_id: Mapped[str] = mapped_column(UUID_TYPE, ForeignKey("orgs.org_uuid"), nullable=False)
    workspace_id: Mapped[str] = mapped_column(UUID_TYPE, ForeignKey("workspaces.workspace_uuid"), nullable=False)

    org = relationship("Org", back_populates="devices")
    workspace = relationship("Workspace", back_populates="devices")
