"""Location alpha API routes."""

from __future__ import annotations

import copy
from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session

from ...core._20_ip_geo import lookup_ip_geo, resolve_client_ip
from ...db._05_session import get_db
from ._01_schemas import LocationAlphaCreate, LocationAlphaRead
from ._02_service import create_location_alpha, get_location_alpha, list_location_alpha

router = APIRouter(prefix="/location-alpha", tags=["location-alpha"])


def _enrich_location_payload(payload: dict, request: Request) -> dict:
    enriched = copy.deepcopy(payload) if payload else {}
    telemetry = enriched.setdefault("telemetry", {})
    location_block = telemetry.setdefault("location", {})

    location_ip = location_block.get("location_ip") or {}
    ip_address = resolve_client_ip(request)
    location_ip["address"] = ip_address
    location_ip["source"] = "server"

    if ip_address:
        geo = lookup_ip_geo(ip_address)
        if geo is not None:
            location_ip["lookup_status"] = "ok"
            location_ip["geo"] = geo
        else:
            location_ip.setdefault("lookup_status", "not_configured")
    else:
        location_ip.setdefault("lookup_status", "missing")

    location_block["location_ip"] = location_ip
    telemetry["location"] = location_block
    enriched["telemetry"] = telemetry
    return enriched


@router.post("", response_model=LocationAlphaRead)
def create_location_alpha_endpoint(
    payload: LocationAlphaCreate,
    request: Request,
    db: Session = Depends(get_db),
) -> LocationAlphaRead:
    enriched_payload = _enrich_location_payload(payload.location_alpha_payload, request)
    data = payload.model_dump()
    data["location_alpha_payload"] = enriched_payload
    record = create_location_alpha(db, LocationAlphaCreate(**data))
    return LocationAlphaRead.model_validate(record)


@router.get("", response_model=list[LocationAlphaRead])
def list_location_alpha_endpoint(
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db),
) -> list[LocationAlphaRead]:
    return [LocationAlphaRead.model_validate(item) for item in list_location_alpha(db, skip, limit)]


@router.get("/{record_id}", response_model=LocationAlphaRead)
def get_location_alpha_endpoint(
    record_id: int,
    db: Session = Depends(get_db),
) -> LocationAlphaRead:
    record = get_location_alpha(db, record_id)
    if not record:
        raise HTTPException(status_code=404, detail="Location alpha record not found")
    return LocationAlphaRead.model_validate(record)
