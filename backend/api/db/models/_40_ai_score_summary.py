"""AI score summary model."""

from __future__ import annotations

from sqlalchemy import ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.types import JSON

from ._00_base import Base, TimestampMixin, UUID_TYPE


class AiScoreSummary(Base, TimestampMixin):
    """Aggregated AI scores for a session."""

    __tablename__ = "ai_score_summaries"

    id: Mapped[int] = mapped_column(primary_key=True)
    session_id: Mapped[str] = mapped_column(String(128), nullable=False)
    session_pulse: Mapped[int | None] = mapped_column(nullable=True)

    keyboard_bot_score: Mapped[float] = mapped_column(nullable=False, default=0.0)
    mouse_bot_score: Mapped[float] = mapped_column(nullable=False, default=0.0)
    device_network_bot_score: Mapped[float] = mapped_column(nullable=False, default=0.0)
    keyboard_behavior_score: Mapped[float] = mapped_column(nullable=False, default=0.0)
    mouse_behavior_score: Mapped[float] = mapped_column(nullable=False, default=0.0)
    behavioral_ensemble_score: Mapped[float] = mapped_column(nullable=False, default=0.0)

    overall_score_100: Mapped[float] = mapped_column(nullable=False, default=0.0)
    overall_score: Mapped[float] = mapped_column(nullable=False, default=0.0)
    anomaly_level: Mapped[str] = mapped_column(String(16), nullable=False, default="low")

    components_json: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)

    org_id: Mapped[str] = mapped_column(UUID_TYPE, ForeignKey("orgs.org_uuid"), nullable=False)
    workspace_id: Mapped[str] = mapped_column(UUID_TYPE, ForeignKey("workspaces.workspace_uuid"), nullable=False)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False)

    org = relationship("Org", back_populates="ai_score_summaries")
    workspace = relationship("Workspace", back_populates="ai_score_summaries")
    user = relationship("User", back_populates="ai_score_summaries")
