"""Keyboard vector cluster assignment model."""

from __future__ import annotations

from sqlalchemy import ForeignKey
from sqlalchemy.orm import Mapped, mapped_column, relationship

from ._00_base import Base, TimestampMixin


class KeyboardVectorClusterAssignment(Base, TimestampMixin):
    """Assignment linking vectors to keyboard clusters with distance."""

    __tablename__ = "keyboard_vector_cluster_assignments"

    id: Mapped[int] = mapped_column(primary_key=True)
    cluster_id: Mapped[int] = mapped_column(
        ForeignKey("keyboard_vector_clusters.id"), nullable=False
    )
    vector_id: Mapped[int] = mapped_column(
        ForeignKey("keyboard_vectors.id"), nullable=False
    )
    distance: Mapped[float] = mapped_column(nullable=False, default=0.0)

    cluster = relationship("KeyboardVectorCluster", back_populates="members")
    vector = relationship("KeyboardVector", back_populates="cluster_assignments")
