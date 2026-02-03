"""Pydantic schemas for demo auth."""

from __future__ import annotations

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


class SecurityQuestion(BaseModel):
    """Security question payload."""

    question: str = Field(..., max_length=255)
    answer: str = Field(..., max_length=255)


class AuthSignup(BaseModel):
    """Signup request payload."""

    username: str = Field(..., max_length=128)
    email: str = Field(..., max_length=255)
    phone_number: str = Field(..., max_length=32)
    mpin: str = Field(..., max_length=4)
    mpin_confirm: str = Field(..., max_length=4)
    password: str = Field(..., min_length=6, max_length=255)
    password_confirm: str = Field(..., min_length=6, max_length=255)
    security_questions: list[SecurityQuestion] = Field(..., min_length=3, max_length=3)
    display_name: str | None = Field(default=None, max_length=255)
    org_code: str = Field(..., max_length=64)
    workspace_code: str = Field(..., max_length=128)

    @field_validator("mpin", "mpin_confirm")
    @classmethod
    def _validate_mpin(cls, value: str) -> str:
        if not value.isdigit() or len(value) != 4:
            raise ValueError("mpin must be exactly 4 digits")
        return value

    @field_validator("email")
    @classmethod
    def _validate_email(cls, value: str) -> str:
        if "@" not in value or value.startswith("@") or value.endswith("@"):
            raise ValueError("email must be valid")
        return value

    @model_validator(mode="after")
    def _validate_passwords(self) -> "AuthSignup":
        if self.password != self.password_confirm:
            raise ValueError("passwords do not match")
        if self.mpin != self.mpin_confirm:
            raise ValueError("mpin does not match")
        if len(self.security_questions) != 3:
            raise ValueError("exactly 3 security questions are required")
        return self


class AuthLogin(BaseModel):
    """Login request payload."""

    username: str | None = Field(default=None, max_length=128)
    password: str | None = Field(default=None, min_length=6, max_length=255)
    phone_number: str | None = Field(default=None, max_length=32)
    mpin: str | None = Field(default=None, max_length=4)
    org_code: str = Field(..., max_length=64)
    workspace_code: str = Field(..., max_length=128)
    anomalous_label: bool | None = Field(default=None)

    @field_validator("mpin")
    @classmethod
    def _validate_login_mpin(cls, value: str | None) -> str | None:
        if value is None:
            return value
        if not value.isdigit() or len(value) != 4:
            raise ValueError("mpin must be exactly 4 digits")
        return value

    @model_validator(mode="after")
    def _validate_login_mode(self) -> "AuthLogin":
        has_password = bool(self.username and self.password)
        has_mpin = bool(self.phone_number and self.mpin)
        if has_password == has_mpin:
            raise ValueError("provide username+password or phone_number+mpin")
        return self


class AuthResponse(BaseModel):
    """Auth response payload."""

    model_config = ConfigDict(from_attributes=True)

    user_id: int
    user_uuid: str | UUID
    user_handle: str
    org_id: str
    workspace_id: str
    session_id: str | None = None
    created_at: datetime | None = None
    updated_at: datetime | None = None
