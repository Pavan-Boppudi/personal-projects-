"""SDK output model."""

from __future__ import annotations

from sqlalchemy import ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.types import JSON

from ._00_base import Base, TimestampMixin, UUID_TYPE


class SdkOutput(Base, TimestampMixin):
    """Stored SDK decision outputs."""

    __tablename__ = "sdk_outputs"

    id: Mapped[int] = mapped_column(primary_key=True)
    session_id: Mapped[str] = mapped_column(String(128), nullable=False)
    session_pulse: Mapped[int | None] = mapped_column(nullable=True)
    output_payload: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)

    org_id: Mapped[str] = mapped_column(UUID_TYPE, ForeignKey("orgs.org_uuid"), nullable=False)
    workspace_id: Mapped[str] = mapped_column(UUID_TYPE, ForeignKey("workspaces.workspace_uuid"), nullable=False)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False)

    org = relationship("Org", back_populates="sdk_outputs")
    workspace = relationship("Workspace", back_populates="sdk_outputs")
    user = relationship("User", back_populates="sdk_outputs")
