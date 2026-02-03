"""User metadata storage for historical trust signals."""

from __future__ import annotations

from sqlalchemy import ForeignKey, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.types import JSON

from ._00_base import Base, TimestampMixin, UUID_TYPE


class UserMeta(Base, TimestampMixin):
    """Key/value JSON metadata for per-user trust history."""

    __tablename__ = "user_meta"
    __table_args__ = (
        UniqueConstraint("workspace_id", "user_id", "meta_key", name="uq_user_meta_key"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    meta_key: Mapped[str] = mapped_column(String(64), nullable=False)
    meta_value: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)

    org_id: Mapped[str] = mapped_column(UUID_TYPE, ForeignKey("orgs.org_uuid"), nullable=False)
    workspace_id: Mapped[str] = mapped_column(UUID_TYPE, ForeignKey("workspaces.workspace_uuid"), nullable=False)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False)

    org = relationship("Org", back_populates="user_meta")
    workspace = relationship("Workspace", back_populates="user_meta")
    user = relationship("User", back_populates="user_meta")
