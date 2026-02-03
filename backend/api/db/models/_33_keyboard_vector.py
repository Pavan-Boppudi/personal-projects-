"""Keyboard vector model."""

from __future__ import annotations

from sqlalchemy import ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.types import JSON

from ._00_base import Base, TimestampMixin, UUID_TYPE


class KeyboardVector(Base, TimestampMixin):
    """Deterministic keyboard feature vector stored for audit and scoring."""

    __tablename__ = "keyboard_vectors"

    id: Mapped[int] = mapped_column(primary_key=True)
    session_id: Mapped[str] = mapped_column(String(128), nullable=False)
    session_pulse: Mapped[int | None] = mapped_column(nullable=True)
    profile_scope: Mapped[str | None] = mapped_column(String(32), nullable=True)
    day_type: Mapped[str | None] = mapped_column(String(16), nullable=True)
    time_bucket: Mapped[str | None] = mapped_column(String(16), nullable=True)
    model_version: Mapped[str] = mapped_column(String(32), nullable=False)
    feature_version: Mapped[str] = mapped_column(String(32), nullable=False)
    vector_dim: Mapped[int] = mapped_column(nullable=False)
    vector_json: Mapped[list] = mapped_column(JSON, default=list, nullable=False)
    features_json: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)
    quality_json: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)
    sample_count: Mapped[int] = mapped_column(nullable=False, default=0)
    qdrant_id: Mapped[str | None] = mapped_column(String(64), nullable=True)

    keyboard_alpha_id: Mapped[int | None] = mapped_column(
        ForeignKey("keyboard_alpha.id"), nullable=True
    )
    org_id: Mapped[str] = mapped_column(UUID_TYPE, ForeignKey("orgs.org_uuid"), nullable=False)
    workspace_id: Mapped[str] = mapped_column(UUID_TYPE, ForeignKey("workspaces.workspace_uuid"), nullable=False)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)

    org = relationship("Org", back_populates="keyboard_vectors")
    workspace = relationship("Workspace", back_populates="keyboard_vectors")
    user = relationship("User", back_populates="keyboard_vectors")
    keyboard_alpha = relationship("KeyboardAlpha", back_populates="keyboard_vectors")
    cluster_assignments = relationship(
        "KeyboardVectorClusterAssignment",
        back_populates="vector",
        cascade="all, delete-orphan",
    )
