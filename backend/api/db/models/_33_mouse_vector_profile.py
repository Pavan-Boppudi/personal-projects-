"""Mouse vector profile model."""

from __future__ import annotations

from sqlalchemy import ForeignKey, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.types import LargeBinary

from ._00_base import Base, TimestampMixin, UUID_TYPE


class MouseVectorProfile(Base, TimestampMixin):
    """Aggregated profile vectors for mouse behavioral baselines."""

    __tablename__ = "mouse_vector_profiles"
    __table_args__ = (
        UniqueConstraint(
            "org_id",
            "workspace_id",
            "user_id",
            "profile_scope",
            "day_type",
            "time_bucket",
            "model_version",
            "feature_version",
            "vector_dim",
            name="uq_mouse_vector_profile_scope",
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    profile_scope: Mapped[str] = mapped_column(String(32), nullable=False, default="global")
    day_type: Mapped[str | None] = mapped_column(String(16), nullable=True)
    time_bucket: Mapped[str | None] = mapped_column(String(16), nullable=True)
    model_version: Mapped[str] = mapped_column(String(64), nullable=False)
    feature_version: Mapped[str] = mapped_column(String(64), nullable=False)
    vector_dim: Mapped[int] = mapped_column(nullable=False)
    vector: Mapped[bytes] = mapped_column(LargeBinary, nullable=False)
    sample_count: Mapped[int] = mapped_column(nullable=False, default=0)

    org_id: Mapped[str] = mapped_column(UUID_TYPE, ForeignKey("orgs.org_uuid"), nullable=False)
    workspace_id: Mapped[str] = mapped_column(UUID_TYPE, ForeignKey("workspaces.workspace_uuid"), nullable=False)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)

    org = relationship("Org", back_populates="mouse_vector_profiles")
    workspace = relationship("Workspace", back_populates="mouse_vector_profiles")
    user = relationship("User", back_populates="mouse_vector_profiles")
