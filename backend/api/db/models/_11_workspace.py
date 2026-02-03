"""Workspace model."""

from __future__ import annotations

from sqlalchemy import ForeignKey, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from ._00_base import Base, TimestampMixin, UUID_TYPE


class Workspace(Base, TimestampMixin):
    """Workspace scoped to an organization."""

    __tablename__ = "workspaces"
    __table_args__ = (
        UniqueConstraint("org_id", "workspace_name", name="uq_workspace_org_name"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    workspace_uuid: Mapped[str] = mapped_column(UUID_TYPE, unique=True, nullable=False)
    workspace_name: Mapped[str] = mapped_column(String(255), nullable=False)
    org_id: Mapped[str] = mapped_column(UUID_TYPE, ForeignKey("orgs.org_uuid"), nullable=False)

    org = relationship("Org", back_populates="workspaces")
    users = relationship(
        "User", back_populates="workspace", cascade="all, delete-orphan"
    )
    devices = relationship(
        "Device", back_populates="workspace", cascade="all, delete-orphan"
    )
    device_alpha = relationship(
        "DeviceAlpha", back_populates="workspace", cascade="all, delete-orphan"
    )
    location_alpha = relationship(
        "LocationAlpha", back_populates="workspace", cascade="all, delete-orphan"
    )
    network_alpha = relationship(
        "NetworkAlpha", back_populates="workspace", cascade="all, delete-orphan"
    )
    keyboard_alpha = relationship(
        "KeyboardAlpha", back_populates="workspace", cascade="all, delete-orphan"
    )
    mouse_alpha = relationship(
        "MouseAlpha", back_populates="workspace", cascade="all, delete-orphan"
    )
    keyboard_bot_scores = relationship(
        "KeyboardBotScore", back_populates="workspace", cascade="all, delete-orphan"
    )
    mouse_bot_scores = relationship(
        "MouseBotScore", back_populates="workspace", cascade="all, delete-orphan"
    )
    mouse_vectors = relationship(
        "MouseVector", back_populates="workspace", cascade="all, delete-orphan"
    )
    mouse_vector_profiles = relationship(
        "MouseVectorProfile", back_populates="workspace", cascade="all, delete-orphan"
    )
    mouse_vector_clusters = relationship(
        "MouseVectorCluster", back_populates="workspace", cascade="all, delete-orphan"
    )
    user_meta = relationship(
        "UserMeta", back_populates="workspace", cascade="all, delete-orphan"
    )
    historical_trust_scores = relationship(
        "HistoricalTrustScore", back_populates="workspace", cascade="all, delete-orphan"
    )
    keyboard_vectors = relationship(
        "KeyboardVector", back_populates="workspace", cascade="all, delete-orphan"
    )
    keyboard_vector_profiles = relationship(
        "KeyboardVectorProfile", back_populates="workspace", cascade="all, delete-orphan"
    )
    keyboard_vector_clusters = relationship(
        "KeyboardVectorCluster", back_populates="workspace", cascade="all, delete-orphan"
    )
    telemetry_batches = relationship(
        "TelemetryBatch", back_populates="workspace", cascade="all, delete-orphan"
    )
    sessions = relationship(
        "Session", back_populates="workspace", cascade="all, delete-orphan"
    )
    api_keys = relationship(
        "ApiKey", back_populates="workspace", cascade="all, delete-orphan"
    )
    audit_logs = relationship(
        "AuditLog", back_populates="workspace", cascade="all, delete-orphan"
    )
    metrics_events = relationship(
        "MetricsEvent", back_populates="workspace", cascade="all, delete-orphan"
    )
    log_entries = relationship(
        "LogEntry", back_populates="workspace", cascade="all, delete-orphan"
    )
    sdk_outputs = relationship(
        "SdkOutput", back_populates="workspace", cascade="all, delete-orphan"
    )
    ai_score_summaries = relationship(
        "AiScoreSummary", back_populates="workspace", cascade="all, delete-orphan"
    )
