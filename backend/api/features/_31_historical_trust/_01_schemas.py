"""Pydantic schemas for historical trust scoring."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field


class HistoricalTrustGeo(BaseModel):
    """Optional geo coordinates for a trust evaluation."""

    lat: float | None = None
    lon: float | None = None
    accuracy: float | None = None


class HistoricalTrustRequest(BaseModel):
    """Request payload for historical trust scoring."""

    session_id: str = Field(..., max_length=128)
    session_pulse: int | None = None
    org_id: str
    workspace_id: str
    user_id: int

    device_id: str | None = Field(default=None, max_length=128)
    ip: str | None = Field(default=None, max_length=64)
    asn: str | None = Field(default=None, max_length=128)
    timezone: str | None = Field(default=None, max_length=64)
    user_agent: str | None = Field(default=None, max_length=512)
    ua_ch_platform: str | None = Field(default=None, max_length=64)
    network_fingerprint: str | None = Field(default=None, max_length=128)
    event_timestamp_ms: int | None = None
    outcome: Literal["success", "fail", "unknown"] | None = None

    geo: HistoricalTrustGeo | None = None


class HistoricalTrustResponse(BaseModel):
    """Historical trust response."""

    trust_score: float
    confidence: float
    status: str
    rule_flags: dict
    components: dict