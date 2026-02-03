"""User UUID mapping model."""

from __future__ import annotations

from sqlalchemy import ForeignKey, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from ._00_base import Base, TimestampMixin


class UserUUID(Base, TimestampMixin):
    """User UUID entries to support multiple UUIDs per user."""

    __tablename__ = "user_uuids"
    __table_args__ = (
        UniqueConstraint("user_id", "user_uuid", name="uq_user_uuid_pair"),
        UniqueConstraint("user_uuid", name="uq_user_uuid"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    user_uuid: Mapped[str] = mapped_column(String(36), nullable=False)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False)

    user = relationship("User", back_populates="uuids")
