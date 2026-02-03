"""Mouse vector cluster assignment model."""

from __future__ import annotations

from sqlalchemy import ForeignKey
from sqlalchemy.orm import Mapped, mapped_column, relationship

from ._00_base import Base, TimestampMixin


class MouseVectorClusterAssignment(Base, TimestampMixin):
    """Assignment linking vectors to clusters with distance."""

    __tablename__ = "mouse_vector_cluster_assignments"

    id: Mapped[int] = mapped_column(primary_key=True)
    distance: Mapped[float] = mapped_column(nullable=False)

    vector_id: Mapped[int] = mapped_column(ForeignKey("mouse_vectors.id"), nullable=False)
    cluster_id: Mapped[int] = mapped_column(ForeignKey("mouse_vector_clusters.id"), nullable=False)

    vector = relationship("MouseVector", back_populates="cluster_assignments")
    cluster = relationship("MouseVectorCluster", back_populates="assignments")
