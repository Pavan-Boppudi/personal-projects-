"""Audit log model."""

from __future__ import annotations

from sqlalchemy import ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.types import JSON

from ._00_base import Base, TimestampMixin, UUID_TYPE


class AuditLog(Base, TimestampMixin):
    """Audit log entries for compliance and traceability."""

    __tablename__ = "audit_logs"

    id: Mapped[int] = mapped_column(primary_key=True)
    action: Mapped[str] = mapped_column(String(120), nullable=False)
    entity_type: Mapped[str] = mapped_column(String(120), nullable=False)
    entity_id: Mapped[str] = mapped_column(String(128), nullable=False)
    audit_metadata: Mapped[dict] = mapped_column(
        "metadata", JSON, default=dict, nullable=False
    )

    org_id: Mapped[str] = mapped_column(UUID_TYPE, ForeignKey("orgs.org_uuid"), nullable=False)
    workspace_id: Mapped[str] = mapped_column(UUID_TYPE, ForeignKey("workspaces.workspace_uuid"), nullable=False)
    actor_user_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id"), nullable=True
    )

    org = relationship("Org", back_populates="audit_logs")
    workspace = relationship("Workspace", back_populates="audit_logs")
    actor_user = relationship("User", back_populates="audit_logs")
