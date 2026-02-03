"""Pydantic schemas for SDK decision output."""

from __future__ import annotations

from typing import Literal

from uuid import UUID

from pydantic import BaseModel, Field, field_validator


class SdkDecisionGeo(BaseModel):
    """Optional geo coordinates for a decision."""

    lat: float | None = None
    lon: float | None = None
    accuracy: float | None = None


class SdkDecisionRequest(BaseModel):
    """Request payload for unified SDK decision output."""

    session_id: str = Field(..., max_length=128)
    session_pulse: int | None = None
    device_client_id: str | None = Field(default=None, max_length=128)
    user_id: int | str | None = None
    user_uuid: str | None = None
    mode: Literal["continuous", "single_event"] | None = None
    action: str | None = Field(default=None, max_length=128)

    org_id: str | None = None
    workspace_id: str | None = None
    org_code: str | None = Field(default=None, max_length=64)
    workspace_code: str | None = Field(default=None, max_length=64)

    include_vectors: bool = False

    ip: str | None = Field(default=None, max_length=64)
    asn: str | None = Field(default=None, max_length=128)
    timezone: str | None = Field(default=None, max_length=64)
    user_agent: str | None = Field(default=None, max_length=512)
    ua_ch_platform: str | None = Field(default=None, max_length=64)
    network_fingerprint: str | None = Field(default=None, max_length=128)
    event_timestamp_ms: int | None = None
    outcome: Literal["success", "fail", "unknown"] | None = None
    geo: SdkDecisionGeo | None = None

    @field_validator("org_id", "workspace_id", mode="before")
    @classmethod
    def _normalize_org_workspace(cls, value: str | None) -> str | None:
        if value is None:
            return None
        if isinstance(value, str):
            trimmed = value.strip()
            if not trimmed:
                return None
            try:
                return str(UUID(trimmed))
            except ValueError:
                return trimmed
        return value


class SdkDecisionResponse(BaseModel):
    """Unified SDK decision response."""

    output_id: int
    kbio_sdk: dict
    policy_checks: dict
    performance: dict | None = None


class SdkDecisionRevalidateRequest(SdkDecisionRequest):
    """Request payload for revalidating a session (e.g., OTP/MFA)."""

    verification: str | None = Field(default=None, max_length=64)
