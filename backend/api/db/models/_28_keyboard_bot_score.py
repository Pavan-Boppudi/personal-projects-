"""Keyboard bot detection score model."""

from __future__ import annotations

from sqlalchemy import ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.types import JSON

from ._00_base import Base, TimestampMixin, UUID_TYPE


class KeyboardBotScore(Base, TimestampMixin):
    """Rule-based keyboard bot detection scores and flags."""

    __tablename__ = "keyboard_bot_scores"

    id: Mapped[int] = mapped_column(primary_key=True)
    session_id: Mapped[str] = mapped_column(String(128), nullable=False)
    score: Mapped[float] = mapped_column(nullable=False)
    confidence: Mapped[float] = mapped_column(nullable=False)
    rule_flags_json: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)
    components_json: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)

    org_id: Mapped[str] = mapped_column(UUID_TYPE, ForeignKey("orgs.org_uuid"), nullable=False)
    workspace_id: Mapped[str] = mapped_column(UUID_TYPE, ForeignKey("workspaces.workspace_uuid"), nullable=False)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)

    org = relationship("Org", back_populates="keyboard_bot_scores")
    workspace = relationship("Workspace", back_populates="keyboard_bot_scores")
    user = relationship("User", back_populates="keyboard_bot_scores")
