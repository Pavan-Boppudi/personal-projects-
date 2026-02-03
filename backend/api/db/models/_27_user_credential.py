"""User credential model."""

from __future__ import annotations

from sqlalchemy import ForeignKey, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.types import JSON

from ._00_base import Base, TimestampMixin, UUID_TYPE


class UserCredential(Base, TimestampMixin):
    """Credential record for demo auth flows."""

    __tablename__ = "user_credentials"
    __table_args__ = (
        UniqueConstraint("workspace_id", "username", name="uq_user_credentials_username"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    username: Mapped[str] = mapped_column(String(128), nullable=False)
    password: Mapped[str] = mapped_column(String(255), nullable=False)
    mpin: Mapped[str] = mapped_column(String(4), nullable=False)
    security_questions_json: Mapped[list] = mapped_column(
        JSON, default=list, nullable=False
    )

    org_id: Mapped[str] = mapped_column(UUID_TYPE, ForeignKey("orgs.org_uuid"), nullable=False)
    workspace_id: Mapped[str] = mapped_column(UUID_TYPE, ForeignKey("workspaces.workspace_uuid"), nullable=False)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False)

    org = relationship("Org")
    workspace = relationship("Workspace")
    user = relationship("User", back_populates="credentials")
