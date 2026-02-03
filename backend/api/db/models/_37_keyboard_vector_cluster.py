"""Keyboard vector clustering model."""

from __future__ import annotations

from sqlalchemy import ForeignKey, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.types import JSON

from ._00_base import Base, TimestampMixin, UUID_TYPE


class KeyboardVectorCluster(Base, TimestampMixin):
    """Cluster centroids for keyboard behavior vectors."""

    __tablename__ = "keyboard_vector_clusters"
    __table_args__ = (
        UniqueConstraint(
            "org_id",
            "workspace_id",
            "user_id",
            "cluster_index",
            "profile_scope",
            "day_type",
            "time_bucket",
            "model_version",
            "feature_version",
            "vector_dim",
            name="uq_keyboard_vector_cluster_index",
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    cluster_index: Mapped[int] = mapped_column(nullable=False)
    profile_scope: Mapped[str] = mapped_column(String(32), nullable=False, default="global")
    day_type: Mapped[str | None] = mapped_column(String(16), nullable=True)
    time_bucket: Mapped[str | None] = mapped_column(String(16), nullable=True)
    model_version: Mapped[str] = mapped_column(String(32), nullable=False)
    feature_version: Mapped[str] = mapped_column(String(32), nullable=False)
    vector_dim: Mapped[int] = mapped_column(nullable=False)
    centroid_json: Mapped[list] = mapped_column(JSON, default=list, nullable=False)
    sample_count: Mapped[int] = mapped_column(nullable=False, default=0)
    distance_sum: Mapped[float] = mapped_column(nullable=False, default=0.0)
    distance_avg: Mapped[float] = mapped_column(nullable=False, default=0.0)
    active: Mapped[bool] = mapped_column(nullable=False, default=True)
    metrics_json: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)

    org_id: Mapped[str] = mapped_column(UUID_TYPE, ForeignKey("orgs.org_uuid"), nullable=False)
    workspace_id: Mapped[str] = mapped_column(UUID_TYPE, ForeignKey("workspaces.workspace_uuid"), nullable=False)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)

    org = relationship("Org", back_populates="keyboard_vector_clusters")
    workspace = relationship("Workspace", back_populates="keyboard_vector_clusters")
    user = relationship("User", back_populates="keyboard_vector_clusters")
    members = relationship(
        "KeyboardVectorClusterAssignment",
        back_populates="cluster",
        cascade="all, delete-orphan",
    )
