"""Mouse behavioral vector model."""

from __future__ import annotations

from sqlalchemy import ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.types import LargeBinary

from ._00_base import Base, TimestampMixin, UUID_TYPE


class MouseVector(Base, TimestampMixin):
    """Mouse behavioral embedding vectors stored for audit and drift scoring."""

    __tablename__ = "mouse_vectors"

    id: Mapped[int] = mapped_column(primary_key=True)
    session_id: Mapped[str] = mapped_column(String(128), nullable=False)
    profile_scope: Mapped[str] = mapped_column(String(32), nullable=False, default="global")
    day_type: Mapped[str | None] = mapped_column(String(16), nullable=True)
    time_bucket: Mapped[str | None] = mapped_column(String(16), nullable=True)
    model_version: Mapped[str] = mapped_column(String(64), nullable=False)
    feature_version: Mapped[str] = mapped_column(String(64), nullable=False)
    vector_dim: Mapped[int] = mapped_column(nullable=False)
    vector: Mapped[bytes] = mapped_column(LargeBinary, nullable=False)
    qdrant_id: Mapped[str | None] = mapped_column(String(128), nullable=True)
    sample_count: Mapped[int] = mapped_column(nullable=False, default=0)

    org_id: Mapped[str] = mapped_column(UUID_TYPE, ForeignKey("orgs.org_uuid"), nullable=False)
    workspace_id: Mapped[str] = mapped_column(UUID_TYPE, ForeignKey("workspaces.workspace_uuid"), nullable=False)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)

    org = relationship("Org", back_populates="mouse_vectors")
    workspace = relationship("Workspace", back_populates="mouse_vectors")
    user = relationship("User", back_populates="mouse_vectors")
    cluster_assignments = relationship(
        "MouseVectorClusterAssignment", back_populates="vector", cascade="all, delete-orphan"
    )
