"""Organization model."""

from __future__ import annotations

from sqlalchemy import String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from ._00_base import Base, TimestampMixin, UUID_TYPE


class Org(Base, TimestampMixin):
    """Top-level organization entity."""

    __tablename__ = "orgs"

    id: Mapped[int] = mapped_column(primary_key=True)
    org_uuid: Mapped[str] = mapped_column(UUID_TYPE, unique=True, nullable=False)
    org_code: Mapped[str] = mapped_column(String(64), unique=True, nullable=False)
    org_name: Mapped[str] = mapped_column(String(255), unique=True, nullable=False)

    workspaces = relationship(
        "Workspace", back_populates="org", cascade="all, delete-orphan"
    )
    users = relationship("User", back_populates="org", cascade="all, delete-orphan")
    devices = relationship(
        "Device", back_populates="org", cascade="all, delete-orphan"
    )
    device_alpha = relationship(
        "DeviceAlpha", back_populates="org", cascade="all, delete-orphan"
    )
    location_alpha = relationship(
        "LocationAlpha", back_populates="org", cascade="all, delete-orphan"
    )
    network_alpha = relationship(
        "NetworkAlpha", back_populates="org", cascade="all, delete-orphan"
    )
    keyboard_alpha = relationship(
        "KeyboardAlpha", back_populates="org", cascade="all, delete-orphan"
    )
    mouse_alpha = relationship(
        "MouseAlpha", back_populates="org", cascade="all, delete-orphan"
    )
    keyboard_bot_scores = relationship(
        "KeyboardBotScore", back_populates="org", cascade="all, delete-orphan"
    )
    mouse_bot_scores = relationship(
        "MouseBotScore", back_populates="org", cascade="all, delete-orphan"
    )
    mouse_vectors = relationship(
        "MouseVector", back_populates="org", cascade="all, delete-orphan"
    )
    mouse_vector_profiles = relationship(
        "MouseVectorProfile", back_populates="org", cascade="all, delete-orphan"
    )
    mouse_vector_clusters = relationship(
        "MouseVectorCluster", back_populates="org", cascade="all, delete-orphan"
    )
    user_meta = relationship(
        "UserMeta", back_populates="org", cascade="all, delete-orphan"
    )
    historical_trust_scores = relationship(
        "HistoricalTrustScore", back_populates="org", cascade="all, delete-orphan"
    )
    keyboard_vectors = relationship(
        "KeyboardVector", back_populates="org", cascade="all, delete-orphan"
    )
    keyboard_vector_profiles = relationship(
        "KeyboardVectorProfile", back_populates="org", cascade="all, delete-orphan"
    )
    keyboard_vector_clusters = relationship(
        "KeyboardVectorCluster", back_populates="org", cascade="all, delete-orphan"
    )
    telemetry_batches = relationship(
        "TelemetryBatch", back_populates="org", cascade="all, delete-orphan"
    )
    sessions = relationship(
        "Session", back_populates="org", cascade="all, delete-orphan"
    )
    api_keys = relationship(
        "ApiKey", back_populates="org", cascade="all, delete-orphan"
    )
    audit_logs = relationship(
        "AuditLog", back_populates="org", cascade="all, delete-orphan"
    )
    metrics_events = relationship(
        "MetricsEvent", back_populates="org", cascade="all, delete-orphan"
    )
    log_entries = relationship(
        "LogEntry", back_populates="org", cascade="all, delete-orphan"
    )
    sdk_outputs = relationship(
        "SdkOutput", back_populates="org", cascade="all, delete-orphan"
    )
    ai_score_summaries = relationship(
        "AiScoreSummary", back_populates="org", cascade="all, delete-orphan"
    )
