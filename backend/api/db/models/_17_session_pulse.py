"""Session pulse model."""

from __future__ import annotations

from sqlalchemy import ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.types import JSON

from ._00_base import Base, TimestampMixin


class SessionPulse(Base, TimestampMixin):
    """Session pulse/event data."""

    __tablename__ = "session_pulses"

    id: Mapped[int] = mapped_column(primary_key=True)
    event_type: Mapped[str] = mapped_column(String(120), nullable=False)
    pulse_payload: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)

    session_id: Mapped[int] = mapped_column(ForeignKey("sessions.id"), nullable=False)

    session = relationship("Session", back_populates="pulses")
