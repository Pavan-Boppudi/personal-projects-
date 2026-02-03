"""User model."""

from __future__ import annotations

from sqlalchemy import ForeignKey, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from ._00_base import Base, TimestampMixin, UUID_TYPE


class User(Base, TimestampMixin):
    """User entity scoped to a workspace."""

    __tablename__ = "users"
    __table_args__ = (
        UniqueConstraint("workspace_id", "user_id", name="uq_user_workspace_user_id"),
        UniqueConstraint("workspace_id", "email", name="uq_user_workspace_email"),
        UniqueConstraint("workspace_id", "phone_number", name="uq_user_workspace_phone"),
        UniqueConstraint("user_uuid", name="uq_user_uuid"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[str] = mapped_column(String(128), nullable=False)
    user_uuid: Mapped[str] = mapped_column(UUID_TYPE, nullable=False, unique=True)
    email: Mapped[str] = mapped_column(String(255), nullable=False)
    phone_number: Mapped[str] = mapped_column(String(32), nullable=False)
    display_name: Mapped[str | None] = mapped_column(String(255), nullable=True)

    org_id: Mapped[str] = mapped_column(UUID_TYPE, ForeignKey("orgs.org_uuid"), nullable=False)
    workspace_id: Mapped[str] = mapped_column(UUID_TYPE, ForeignKey("workspaces.workspace_uuid"), nullable=False)

    org = relationship("Org", back_populates="users")
    workspace = relationship("Workspace", back_populates="users")
    uuids = relationship(
        "UserUUID", back_populates="user", cascade="all, delete-orphan"
    )
    sessions = relationship(
        "Session", back_populates="user", cascade="all, delete-orphan"
    )
    audit_logs = relationship("AuditLog", back_populates="actor_user")
    credentials = relationship(
        "UserCredential", back_populates="user", cascade="all, delete-orphan"
    )
    keyboard_bot_scores = relationship(
        "KeyboardBotScore", back_populates="user", cascade="all, delete-orphan"
    )
    mouse_bot_scores = relationship(
        "MouseBotScore", back_populates="user", cascade="all, delete-orphan"
    )
    mouse_vectors = relationship(
        "MouseVector", back_populates="user", cascade="all, delete-orphan"
    )
    mouse_vector_profiles = relationship(
        "MouseVectorProfile", back_populates="user", cascade="all, delete-orphan"
    )
    mouse_vector_clusters = relationship(
        "MouseVectorCluster", back_populates="user", cascade="all, delete-orphan"
    )
    user_meta = relationship(
        "UserMeta", back_populates="user", cascade="all, delete-orphan"
    )
    historical_trust_scores = relationship(
        "HistoricalTrustScore", back_populates="user", cascade="all, delete-orphan"
    )
    keyboard_vectors = relationship(
        "KeyboardVector", back_populates="user", cascade="all, delete-orphan"
    )
    keyboard_vector_profiles = relationship(
        "KeyboardVectorProfile", back_populates="user", cascade="all, delete-orphan"
    )
    keyboard_vector_clusters = relationship(
        "KeyboardVectorCluster", back_populates="user", cascade="all, delete-orphan"
    )
    sdk_outputs = relationship(
        "SdkOutput", back_populates="user", cascade="all, delete-orphan"
    )
    ai_score_summaries = relationship(
        "AiScoreSummary", back_populates="user", cascade="all, delete-orphan"
    )
